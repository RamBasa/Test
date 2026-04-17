"""Async MongoDB persistence for QC reports."""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase

from .models import QCReport


class ReportStore:
    def __init__(self, db: AsyncIOMotorDatabase, collection: str = "qc_reports"):
        self.collection = db[collection]

    async def save(self, report: QCReport) -> QCReport:
        doc = report.model_dump()
        doc["created_at"] = doc["created_at"].isoformat()
        doc["comparison_type"] = doc["comparison_type"] if isinstance(doc["comparison_type"], str) else doc["comparison_type"]
        for issue in doc.get("issues", []):
            issue["severity"] = issue["severity"] if isinstance(issue["severity"], str) else issue["severity"]
        await self.collection.insert_one(doc)
        return report

    async def list(self, limit: int = 100) -> List[dict]:
        docs = await self.collection.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
        for d in docs:
            if isinstance(d.get("created_at"), str):
                try:
                    d["created_at"] = datetime.fromisoformat(d["created_at"])
                except ValueError:
                    pass
        return docs

    async def get(self, report_id: str) -> Optional[dict]:
        doc = await self.collection.find_one({"id": report_id}, {"_id": 0})
        if doc and isinstance(doc.get("created_at"), str):
            try:
                doc["created_at"] = datetime.fromisoformat(doc["created_at"])
            except ValueError:
                pass
        return doc
