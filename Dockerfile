FROM python:3.12-slim AS dependencies

WORKDIR /build
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir --no-compile --prefix=/install -r requirements.txt

FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATABASE_URL=sqlite:////data/studyflow.db

RUN groupadd --gid 10001 studyflow \
    && useradd --uid 10001 --gid studyflow --no-create-home --system studyflow \
    && install -d -o studyflow -g studyflow -m 0750 /data

WORKDIR /app
COPY --from=dependencies /install/ /usr/local/
COPY backend/ ./backend/

USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD ["python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/health', timeout=2).close()"]

CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
