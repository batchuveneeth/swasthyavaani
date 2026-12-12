from abc import ABC, abstractmethod
from dataclasses import dataclass
from app.readers.schema import RawPrescriptionOutput


class ReaderUnavailableError(RuntimeError):
    """Raised when a reader is disabled, unconfigured, rate-limited, or missing local runtime."""


class ReaderMalformedError(ValueError):
    """Raised when a reader produces malformed or schema-invalid output."""


@dataclass
class ReaderResponse:
    reader_id: str
    output: RawPrescriptionOutput
    latency_ms: int


class PrescriptionReader(ABC):
    reader_id: str
    is_cloud: bool = False

    @abstractmethod
    def is_available(self) -> bool:
        ...

    @abstractmethod
    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        ...
