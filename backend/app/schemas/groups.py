from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator


class GroupCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    subject: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)
    is_class: bool = False

    @field_validator("name", "subject", "description")
    @classmethod
    def strip_text(cls, value: str, info: ValidationInfo) -> str:
        value = value.strip()
        if info.field_name != "description" and not value:
            raise ValueError("This field cannot be empty.")
        return value


class GroupJoin(BaseModel):
    code: str = Field(min_length=4, max_length=32, pattern=r"^[A-Za-z0-9-]+$")

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.upper()


class GroupRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    name: str
    subject: str
    description: str
    type: str = Field(validation_alias="group_type")
    owner: str
    member_count: int
    shared_deck_count: int
    progress: int | None
    activity: str
    code: str
