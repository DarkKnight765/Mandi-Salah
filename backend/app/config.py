"""Settings loaded from backend/.env. Secrets never leave this object; don't log it."""
from pathlib import Path

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND / ".env", extra="ignore")

    anthropic_api_key: str = ""
    claude_model: str = "claude-opus-5-5"
    # used when ANTHROPIC_API_KEY is empty: any OpenAI-compatible chat API. Gemini by default (free tier); for Grok
    # set LLM_BASE_URL=https://api.x.ai/v1 and LLM_MODEL to a Grok model
    llm_api_key: str = Field("", validation_alias=AliasChoices("LLM_API_KEY", "GEMINI_API_KEY"))
    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/"
    llm_model: str = "gemini-3.8-flash"

    datagov_api_key: str = ""
    ceda_api_key: str = ""

    bhashini_user_id: str = ""
    bhashini_api_key: str = ""

    wa_phone_number_id: str = ""
    wa_access_token: str = ""
    wa_app_secret: str = ""
    wa_verify_token: str = ""
    wa_graph_version: str = "v26.0"

    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""

    textbee_api_key: str = ""
    textbee_device_id: str = ""
    textbee_webhook_secret: str = ""   # the secret given when the webhook was registered

    public_base_url: str = ""
    # where answer links point; on Render it defaults to the service's own address, which serves the web app too
    frontend_url: str = Field("", validation_alias=AliasChoices("FRONTEND_URL", "RENDER_EXTERNAL_URL"))

    data_dir: Path = BACKEND / "data"
    db_path: Path = BACKEND / "data" / "mandi.db"


settings = Settings()
