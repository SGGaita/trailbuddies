"""The R2/S3 storage must offer everything the routes call on it, not just what local tests use."""

import inspect
import re
from pathlib import Path

from botocore.stub import Stubber

from app.settings import get_settings
from app.storage import LocalStorage, S3Storage

APP = Path(__file__).resolve().parents[1] / "app"
LOCAL_ONLY = {"check", "path"}  # the local blob routes sign and stream files themselves


def test_s3_storage_has_every_method_the_app_calls():
    used = set()
    for f in APP.rglob("*.py"):
        used |= set(re.findall(r"\bstorage\.([a-z_]+)\(", f.read_text()))
    missing = sorted(m for m in used - LOCAL_ONLY if not callable(getattr(S3Storage, m, None)))
    assert missing == [], f"S3Storage lacks {missing}"
    # Same arguments as the local storage, so a route works with either.
    for m in used - LOCAL_ONLY:
        if hasattr(LocalStorage, m):
            local = list(inspect.signature(getattr(LocalStorage, m)).parameters)
            remote = list(inspect.signature(getattr(S3Storage, m)).parameters)
            assert local == remote, m


def test_s3_put_replaces_the_upload_with_its_type():
    s = get_settings().model_copy(
        update={
            "s3_bucket": "media",
            "s3_region": "auto",
            "s3_access_key": "k",
            "s3_secret_key": "s",
            "env": "production",
        }
    )
    store = S3Storage(s)
    with Stubber(store.client) as stub:
        stub.add_response(
            "put_object",
            {},
            {"Bucket": "media", "Key": "media/01ABC", "Body": b"RIFF", "ContentType": "audio/wav"},
        )
        store.put("01ABC", b"RIFF", "audio/wav")
        stub.assert_no_pending_responses()
