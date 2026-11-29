#!/usr/bin/env python3
"""Build a privacy-minimized, campaign-level JSON snapshot from the supplied XLSX."""

from __future__ import annotations

import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "drive-download-20261129T121728Z-1-001" / "Attendee Dataset.xlsx"
OUTPUT = ROOT / "data" / "attendee_metrics.json"
NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "rel": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}
EXCEL_EPOCH = datetime(1899, 12, 30)


def _column_index(cell_ref: str) -> int:
    letters = re.match(r"[A-Z]+", cell_ref)
    if not letters:
        raise ValueError(f"Unexpected spreadsheet cell reference: {cell_ref}")
    index = 0
    for letter in letters.group():
        index = index * 26 + ord(letter) - ord("A") + 1
    return index - 1


def read_sheet(archive: zipfile.ZipFile, sheet_name: str) -> list[dict[str, str]]:
    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    relation_targets = {item.attrib["Id"]: item.attrib["Target"] for item in relationships}
    sheet = next(
        (item for item in workbook.find("main:sheets", NS) if item.attrib["name"] == sheet_name),
        None,
    )
    if sheet is None:
        raise ValueError(f"Missing required source sheet: {sheet_name}")
    target = relation_targets[sheet.attrib[f"{{{NS['rel']}}}id"]].lstrip("/")
    sheet_path = target if target.startswith("xl/") else f"xl/{target}"

    shared_strings: list[str] = []
    if "xl/sharedStrings.xml" in archive.namelist():
        shared_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
        shared_strings = [
            "".join(node.text or "" for node in item.findall(".//main:t", NS))
            for item in shared_root.findall("main:si", NS)
        ]

    root = ET.fromstring(archive.read(sheet_path))
    parsed_rows: list[list[str]] = []
    for row in root.findall(".//main:sheetData/main:row", NS):
        values: list[str] = []
        for cell in row.findall("main:c", NS):
            column = _column_index(cell.attrib["r"])
            values.extend([""] * (column - len(values) + 1))
            value = cell.find("main:v", NS)
            text = value.text if value is not None else ""
            if cell.attrib.get("t") == "s" and text:
                text = shared_strings[int(text)]
            elif cell.attrib.get("t") == "inlineStr":
                text = "".join(node.text or "" for node in cell.findall(".//main:t", NS))
            values[column] = text
        if values:
            parsed_rows.append(values)

    if not parsed_rows:
        return []
    headers = parsed_rows[0]
    return [
        {headers[index]: value for index, value in enumerate(row) if index < len(headers)}
        for row in parsed_rows[1:]
        if any(row)
    ]


def deduplicate(rows: list[dict[str, str]], key: str) -> list[dict[str, str]]:
    unique: dict[str, dict[str, str]] = {}
    for row in rows:
        identity = row.get(key, "")
        if not identity:
            raise ValueError(f"Missing {key} in source record")
        if identity in unique and unique[identity] != row:
            raise ValueError(f"Conflicting source records share {key}={identity}")
        unique[identity] = row
    return list(unique.values())


def number(row: dict[str, str], field: str) -> float:
    return float(row.get(field) or 0)


def excel_date(serial: float) -> date:
    return (EXCEL_EPOCH + timedelta(days=serial)).date()


def main() -> None:
    if not SOURCE.exists():
        raise FileNotFoundError(f"Source workbook not found: {SOURCE}")

    with zipfile.ZipFile(SOURCE) as archive:
        target_versions = read_sheet(archive, "Targets")
        campaigns = read_sheet(archive, "Campaigns")
        daily = deduplicate(read_sheet(archive, "Daily Marketing"), "activity_id")
        registrations = deduplicate(read_sheet(archive, "Registrations"), "registration_id")
        checkins = deduplicate(read_sheet(archive, "Check-ins"), "event_id")
        people = {
            person["person_id"]: person
            for person in deduplicate(read_sheet(archive, "People"), "person_id")
        }
        event = read_sheet(archive, "Event")[0]

    latest_target = max(target_versions, key=lambda row: number(row, "effective_at"))
    start = number(event, "event_starts_at")
    end = number(event, "event_ends_at")
    eligible_checkins = [
        row
        for row in checkins
        if row.get("person_id") in people
        and people[row["person_id"]].get("person_type") == "external"
        and row.get("result") == "admitted"
        and row.get("verification") == "verified"
        and start <= number(row, "occurred_at") <= end
    ]
    unique_visitors = {row["person_id"] for row in eligible_checkins}
    registrations_by_campaign = Counter(row["campaign_id"] for row in registrations)
    visitors_by_campaign: dict[str, set[str]] = defaultdict(set)
    for row in eligible_checkins:
        if row.get("campaign_id"):
            visitors_by_campaign[row["campaign_id"]].add(row["person_id"])

    weekly: dict[str, dict[str, float]] = defaultdict(
        lambda: {"impressions": 0, "clicks": 0, "sessions": 0, "starts": 0, "spend": 0}
    )
    campaign_activity: dict[str, dict[str, float]] = defaultdict(
        lambda: {"impressions": 0, "clicks": 0, "reportedReach": 0, "sessions": 0, "starts": 0, "spend": 0}
    )
    for row in daily:
        day = excel_date(number(row, "activity_date"))
        week = (day - timedelta(days=day.weekday())).isoformat()
        week_data = weekly[week]
        campaign_data = campaign_activity[row["campaign_id"]]
        for field, output_field in (
            ("impressions", "impressions"),
            ("clicks", "clicks"),
            ("landing_page_sessions", "sessions"),
            ("registration_starts", "starts"),
            ("marketing_spend_inr", "spend"),
        ):
            amount = number(row, field)
            week_data[output_field] += amount
            campaign_data[output_field] += amount
        campaign_data["reportedReach"] += number(row, "reported_reach")

    total_registrations = len(registrations)
    total_spend = sum(number(row, "marketing_spend_inr") for row in daily)
    total_activity = {
        "impressions": sum(number(row, "impressions") for row in daily),
        "clicks": sum(number(row, "clicks") for row in daily),
        "reportedReach": sum(number(row, "reported_reach") for row in daily),
        "sessions": sum(number(row, "landing_page_sessions") for row in daily),
        "starts": sum(number(row, "registration_starts") for row in daily),
        "spend": total_spend,
    }

    campaign_data = []
    for source_campaign in campaigns:
        identity = source_campaign["campaign_id"]
        activity = campaign_activity[identity]
        count = registrations_by_campaign[identity]
        spend = activity["spend"]
        campaign_data.append(
            {
                "id": identity,
                "name": source_campaign["campaign_name"],
                "channel": source_campaign["channel"],
                "audience": source_campaign["target_audience"],
                "objective": source_campaign["objective"],
                "owner": source_campaign["owner_name"],
                "impressions": int(activity["impressions"]),
                "clicks": int(activity["clicks"]),
                "reportedReach": int(activity["reportedReach"]),
                "sessions": int(activity["sessions"]),
                "starts": int(activity["starts"]),
                "spend": int(spend),
                "registrations": count,
                "attributedVisitors": len(visitors_by_campaign[identity]),
                "registrationGoal": round(
                    number(latest_target, "registration_goal") * count / total_registrations
                ),
                "budgetGoal": round(
                    number(latest_target, "marketing_budget_inr") * spend / total_spend
                )
                if total_spend
                else 0,
            }
        )
    campaign_data[max(
        range(len(campaign_data)), key=lambda index: campaign_data[index]["registrations"]
    )]["registrationGoal"] += int(number(latest_target, "registration_goal")) - sum(
        campaign["registrationGoal"] for campaign in campaign_data
    )

    output = {
        "source": {
            "event": event["event_name"],
            "fictional": event.get("fictional") == "1",
            "eventStart": excel_date(start).isoformat(),
            "eventEnd": excel_date(end).isoformat(),
            "timezone": event["timezone"],
            "workbook": SOURCE.name,
            "method": "Deduplicated stable IDs; attendees are distinct external person IDs with a verified admitted check-in during event hours.",
        },
        "targets": {
            "registrations": int(number(latest_target, "registration_goal")),
            "visitors": int(number(latest_target, "unique_external_visitors_goal")),
            "budget": int(number(latest_target, "marketing_budget_inr")),
            "version": latest_target["target_version"],
        },
        "metrics": {
            **{key: int(value) for key, value in total_activity.items()},
            "registrations": total_registrations,
            "verifiedVisitors": len(unique_visitors),
            "externalPeople": sum(1 for person in people.values() if person["person_type"] == "external"),
            "deduplicatedActivityRows": len(daily),
            "deduplicatedRegistrationRows": len(registrations),
            "deduplicatedCheckinRows": len(checkins),
            "eligibleVerifiedCheckins": len(eligible_checkins),
        },
        "campaigns": campaign_data,
        "weekly": [
            {"week": week, **{key: int(value) for key, value in metrics.items()}}
            for week, metrics in sorted(weekly.items())
        ],
        "notes": [
            "The supplied workbook describes a fictional 2025 event; all source records are synthetic.",
            "Reported reach and impressions are platform totals, not deduplicated people.",
            "Campaign-attributed visitors can overlap and must not be added to reproduce the event-wide unique visitor total.",
            "Campaign-level target allocations are modelled by historical share because the source has event-level targets only.",
            "Recorded marketing spend is net posted activity; it is not the same as the approved budget.",
        ],
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    print(
        f"Wrote {OUTPUT.relative_to(ROOT)}: "
        f"{total_registrations:,} registrations, {len(unique_visitors):,} verified unique visitors, "
        f"₹{total_spend:,.0f} spend."
    )


if __name__ == "__main__":
    main()
