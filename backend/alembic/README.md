# Database migrations

The application currently creates its two initial tables at startup so a first local run stays simple.

Before changing a production schema, initialize Alembic in this directory and generate a reviewed migration instead of relying on `create_all`. The SQLAlchemy metadata is in `app/db/base.py`; models are imported by `app/models/__init__.py`.
