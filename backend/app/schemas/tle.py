from pydantic import BaseModel


class TLEIngestResponse(BaseModel):
    saved_objects: int