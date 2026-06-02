# Penelope app image. Slim, standalone — the only runtime is Python + the app.
FROM python:3.12-slim

WORKDIR /app

# deps first for layer caching
COPY pyproject.toml ./
COPY penelope ./penelope
COPY db ./db
RUN pip install --no-cache-dir .

EXPOSE 8000
CMD ["uvicorn", "penelope.app:app", "--host", "0.0.0.0", "--port", "8000"]
