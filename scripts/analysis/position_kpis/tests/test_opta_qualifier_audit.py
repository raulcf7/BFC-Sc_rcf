import unittest
from io import BytesIO

from scripts.analysis.position_kpis.audit_opta_qualifiers import audit_events, emit_text


class FakeWindowsStdout:
    encoding = "cp1252"

    def __init__(self):
        self.buffer = BytesIO()

    def write(self, text):
        text.encode(self.encoding)

    def flush(self):
        pass


class OptaQualifierAuditTests(unittest.TestCase):
    def test_audit_maps_raw_event_and_qualifier_ids(self):
        report = audit_events(
            [
                {
                    "eventId": 10,
                    "typeId": 16,
                    "periodId": 1,
                    "outcome": 1,
                    "playerId": "p1",
                    "playerName": "Finisher",
                    "x": 88,
                    "y": 50,
                    "qualifier": [
                        {"qualifierId": 148, "value": "0.42"},
                        {"qualifierId": 55, "value": "9"},
                    ],
                }
            ]
        )

        self.assertEqual(report["total_events"], 1)
        self.assertEqual(report["event_types"]["Goal"]["count"], 1)
        self.assertEqual(report["qualifiers"]["Shot Xg"]["count"], 1)
        self.assertEqual(report["qualifiers"]["Shot Xg"]["event_types"]["Goal"], 1)
        self.assertEqual(report["qualifiers"]["Shot Xg"]["examples"][0]["value"], "0.42")
        self.assertEqual(report["kpi_candidate_qualifiers"]["xg"]["count"], 1)

    def test_audit_groups_related_events_and_crosses_for_shot_chain_work(self):
        report = audit_events(
            [
                {
                    "eventId": 21,
                    "typeName": "Pass",
                    "playerName": "Creator",
                    "qualifiers": [
                        {"qualifierId": 2, "qualifierName": "Cross"},
                        {"qualifierId": 210, "qualifierName": "Assist"},
                    ],
                },
                {
                    "eventId": 22,
                    "typeName": "Goal",
                    "playerName": "Finisher",
                    "qualifiers": [
                        {"qualifierId": 55, "qualifierName": "Related Event ID", "value": "21"},
                        {"qualifierId": 148, "qualifierName": "Shot Xg", "value": "0.18"},
                    ],
                },
            ]
        )

        self.assertEqual(report["qualifiers"]["Cross"]["event_types"]["Pass"], 1)
        self.assertEqual(report["qualifiers"]["Related Event ID"]["event_types"]["Goal"], 1)
        self.assertEqual(report["kpi_candidate_qualifiers"]["shot_chain_links"]["count"], 1)
        self.assertEqual(report["kpi_candidate_qualifiers"]["crosses"]["count"], 1)

    def test_emit_text_writes_utf8_when_console_encoding_cannot_encode_text(self):
        stdout = FakeWindowsStdout()

        emit_text("Stanišić\n", stdout=stdout)

        self.assertEqual(stdout.buffer.getvalue().decode("utf-8"), "Stanišić\n")


if __name__ == "__main__":
    unittest.main()
