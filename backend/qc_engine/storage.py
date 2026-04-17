"""Async MongoDB persistence for QC reports and batch runs."""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase

from .models import BatchRun, QCReport


class ReportStore:
    def __init__(self, db: AsyncIOMotorDatabase, collection: str = "qc_reports"):
        self.collection = db[collection]

    async def save(self, report: QCReport) -> QCReport:
        doc = report.model_dump()
        doc["created_at"] = doc["created_at"].isoformat()
        await self.collection.insert_one(doc)
        return report

    async def list(
        self, limit: int = 100, batch_id: Optional[str] = None
    ) -> List[dict]:
        query: dict = {}
        if batch_id:
            query["batch_id"] = batch_id
        docs = (
            await self.collection.find(query, {"_id": 0})
            .sort("created_at", -1)
            .to_list(limit)
        )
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


class BatchStore:
    def __init__(self, db: AsyncIOMotorDatabase, collection: str = "qc_batches"):
        self.collection = db[collection]

    async def save(self, batch: BatchRun) -> BatchRun:
        doc = batch.model_dump()
        doc["created_at"] = doc["created_at"].isoformat()
        await self.collection.insert_one(doc)
        return batch

    async def get(self, batch_id: str) -> Optional[dict]:
        doc = await self.collection.find_one({"id": batch_id}, {"_id": 0})
        if doc and isinstance(doc.get("created_at"), str):
            try:
                doc["created_at"] = datetime.fromisoformat(doc["created_at"])
            except ValueError:
                pass
        return doc

    async def list(self, limit: int = 50) -> List[dict]:
        docs = (
            await self.collection.find({}, {"_id": 0})
            .sort("created_at", -1)
            .to_list(limit)
        )
        for d in docs:
            if isinstance(d.get("created_at"), str):
                try:
                    d["created_at"] = datetime.fromisoformat(d["created_at"])
                except ValueError:
                    pass
        return docs
