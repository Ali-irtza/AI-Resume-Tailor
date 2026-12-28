FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer fonts-liberation2 fonts-crosextra-carlito && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --create-home renderer && chown -R renderer:renderer /app
USER renderer
ENV PORT=8000
EXPOSE 8000
CMD ["python", "server.py"]
