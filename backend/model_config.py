"""Read model credentials only on the server. File credentials are pinned to DeepSeek."""
from dataclasses import dataclass, field
import os
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DEEPSEEK = "https://api.deepseek.com"


@dataclass(frozen=True)
class ModelConfig:
    key: str = field(default="", repr=False)
    url: str = ""
    model: str | None = None
    provider: str | None = None


def server_model(*, offline=False):
    if offline or os.getenv("TEAHOUSE_OFFLINE", "").lower() in ("1", "true", "yes"):
        return ModelConfig()
    # Only an explicit generic credential may be sent to a custom endpoint.
    generic = os.getenv("LLM_API_KEY", "").strip()
    if generic:
        url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        deepseek = urlsplit(url).hostname == "api.deepseek.com"
        model = os.getenv("LLM_MODEL") or ("deepseek-flash" if deepseek else "gpt-4o-mini")
        return ModelConfig(generic, url, model, "DeepSeek" if deepseek else "兼容接口")

    key = os.getenv("DEEPSEEK_API_KEY", "").strip()
    for name in ("apikey.txt", "apikey"):
        if key:
            break
        file = ROOT / name
        if file.is_file():
            key = file.read_text(encoding="utf-8-sig").strip()
    if not key:
        return ModelConfig()
    if not key.isascii() or any(not 33 <= ord(ch) <= 126 for ch in key):
        raise ValueError("DeepSeek 密钥格式错误，请使用只含一行密钥的 UTF-8 文件。")
    return ModelConfig(key, DEEPSEEK, os.getenv("DEEPSEEK_MODEL") or "deepseek-flash", "DeepSeek")
