"""DynamoDB cache with explicit expiry and graceful degradation."""
import hashlib
import json
import logging
import os
import time

log = logging.getLogger(__name__)

MAX_TTL_SECONDS = 180 * 60
DEFAULT_TTL_SECONDS = 1800


def _flag(value, default=True):
    if value is None:
        return default
    return str(value).strip().lower() not in {"0", "false", "no", "off", ""}


def make_key(namespace, parts):
    raw = json.dumps(parts, sort_keys=True, separators=(",", ":"), default=str)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]
    return f"{namespace}:{digest}"


class DynamoCache:
    def __init__(self, table_name=None, ttl_seconds=None, enabled=None, client=None, clock=time.time):
        self.table_name = table_name if table_name is not None else os.getenv("CACHE_TABLE_NAME")
        raw_ttl = ttl_seconds if ttl_seconds is not None else os.getenv("CACHE_TTL_SECONDS", DEFAULT_TTL_SECONDS)
        try:
            self.ttl_seconds = min(max(int(raw_ttl), 1), MAX_TTL_SECONDS)
        except (TypeError, ValueError):
            self.ttl_seconds = DEFAULT_TTL_SECONDS
        self.enabled = (
            _flag(enabled if enabled is not None else os.getenv("CACHE_ENABLED", "true"))
            and bool(self.table_name)
        )
        self._client = client
        self._clock = clock

    @property
    def client(self):
        if not self.enabled:
            return None
        if self._client is None:
            try:
                import boto3

                region = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION")
                kwargs = {"region_name": region} if region else {}
                self._client = boto3.resource("dynamodb", **kwargs).Table(self.table_name)
            except ImportError:
                log.warning("DynamoDB cache disabled: boto3 is not available")
                self.enabled = False
                return None
            except Exception as exc:
                log.warning("DynamoDB cache disabled: %s", type(exc).__name__)
                self.enabled = False
                return None
        return self._client

    def get(self, key):
        table = self.client
        if table is None:
            return None
        try:
            item = table.get_item(Key={"pk": key}, ConsistentRead=True).get("Item")
        except Exception as exc:
            log.warning("DynamoDB cache get failed: %s", type(exc).__name__)
            return None
        if not item:
            return None
        try:
            if float(item["expiresAt"]) <= self._clock():
                return None
        except (KeyError, TypeError, ValueError):
            return None
        try:
            return json.loads(item["payload"])
        except (KeyError, TypeError, ValueError) as exc:
            log.warning("DynamoDB cache payload invalid: %s", type(exc).__name__)
            return None

    def put(self, key, value, ttl_seconds=None):
        table = self.client
        if table is None:
            return
        try:
            payload = json.dumps(value, separators=(",", ":"))
        except (TypeError, ValueError) as exc:
            log.warning("DynamoDB cache payload not serializable: %s", type(exc).__name__)
            return
        now = int(self._clock())
        raw_ttl = self.ttl_seconds if ttl_seconds is None else ttl_seconds
        try:
            ttl = min(max(int(raw_ttl), 1), MAX_TTL_SECONDS)
        except (TypeError, ValueError):
            ttl = self.ttl_seconds
        expires = now + ttl
        try:
            table.put_item(Item={
                "pk": key,
                "payload": payload,
                "cachedAt": now,
                "expiresAt": expires,
                "ttl": expires,
            })
        except Exception as exc:
            log.warning("DynamoDB cache put failed: %s", type(exc).__name__)

    def get_or_load(self, key, loader, ttl_seconds=None):
        hit = self.get(key)
        if hit is not None:
            return hit
        value = loader()
        self.put(key, value, ttl_seconds)
        return value
