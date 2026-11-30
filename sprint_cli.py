import json
from datetime import date
from pathlib import Path

DATA_FILE = Path("sprints.json")
REPORT_FILE = Path("PROGRESS.md")


def load_sprints() -> list[dict]:
    if not DATA_FILE.exists():
        return []
    with DATA_FILE.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_sprints(sprints: list[dict]) -> None:
    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(sprints, f, indent=2)


def write_markdown_report(sprints: list[dict]) -> None:
    total_minutes = sum(item["minutes"] for item in sprints)
    lines = [
        "# Study Sprint Log",
        "",
        f"**Total Focus Time:** {total_minutes} minutes ({total_minutes / 60:.1f} hrs)",
        "",
        "| Date | Subject | Duration (min) | Notes |",
        "| --- | --- | ---: | --- |",
    ]
    for item in reversed(sprints):
        lines.append(
            f"| {item['date']} | {item['subject']} | {item['minutes']} | {item['note']} |"
        )
    REPORT_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


def add_sprint() -> None:
    subject = input("Subject: ").strip() or "General Study"
    raw_minutes = input("Duration in minutes (default 25): ").strip()
    minutes = int(raw_minutes) if raw_minutes.isdigit() and int(raw_minutes) > 0 else 25
    note = input("What did you cover?: ").strip() or "Focused session"

    sprints = load_sprints()
    sprints.append(
        {
            "id": str(len(sprints) + 1),
            "subject": subject,
            "minutes": minutes,
            "note": note,
            "date": date.today().isoformat(),
        }
    )
    save_sprints(sprints)
    write_markdown_report(sprints)
    print(f"Saved {minutes} min sprint for '{subject}' and updated PROGRESS.md.")


if __name__ == "__main__":
    add_sprint()