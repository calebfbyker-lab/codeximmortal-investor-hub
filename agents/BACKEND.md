# Model backend (agent.py)

`agent.py` is the command the runner starts inside the sandbox. It sends the task, claims.csv and a file list to a model, expects JSON edits back, checks every path, and writes the files. The model only returns text; nothing the model says is executed.

Status: 7 unit tests passed against a stub HTTP server in the author's sandbox. No real model has been called yet.

Allowed by default: up to 5 edits of at most 50 KB each, in `.md`, `.txt`, `.csv`, `.json` files. Refused: absolute paths, `..`, `.git`, protected paths, other extensions, and non-JSON replies. Code edits need `AGENT_ALLOW_CODE=1`.

## Local model (Ollama)

```
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen2.5-coder:3b        # or any model you choose
```

`~/.codeximmortal-agent/config.json`:

```
{"backend_cmd": ["python3", "/home/<you>/codeximmortal-investor-hub/agents/agent.py"],
 "sandbox_net": true, "model": "qwen2.5-coder:3b"}
```

Set the environment variables before running the runner: `export AGENT_MODEL=qwen2.5-coder:3b`. The default URL is `http://127.0.0.1:11434`. `sandbox_net` must be true, otherwise the sandbox cannot reach the model server.

## API model

Set `AGENT_API_STYLE=openai`, `AGENT_MODEL_URL=<base url>`, `AGENT_MODEL=<name>` and `AGENT_API_KEY=<key>`. Keep the key out of the repo and out of config files that are committed.

## Limits

- With `sandbox_net: true` the backend can reach the whole network, not only the model. The script is reviewed code and the model's reply is only data, but this is weaker than no network.
- Small models often return invalid JSON or empty edits. Those runs are rejected or produce no change, not harm.
