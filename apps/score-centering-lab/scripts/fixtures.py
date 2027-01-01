"""Write tests/fixtures.json from the JAX reference loss published in the
score-centering README (https://github.com/martin-marek/score-centering, MIT,
Copyright (c) 2026 Martin Marek). The function below is that snippet without the
importance-sampling weights; the full notice is in src/core/loss.ts.

Run: uv run --no-project --with jax python scripts/fixtures.py
"""
import json
from pathlib import Path

import jax
import jax.numpy as jnp
from jax.lax import stop_gradient as sg

jax.config.update("jax_enable_x64", True)


def score_centering_loss(train_logp, samp_logp, topk_ids, sampled_token, advantage, eps=1e-6):
    head_logp = jnp.take_along_axis(train_logp, topk_ids, axis=-1)
    token_logp = train_logp[sampled_token]
    p_head, q_head = jnp.exp(head_logp), jnp.exp(samp_logp)
    p_tail = jnp.maximum(1 - p_head.sum(-1), eps)
    q_tail = jnp.maximum(1 - q_head.sum(-1), eps)
    rho = q_tail / p_tail
    residual = q_head - rho * p_head
    correction = (sg(residual) * head_logp).sum(-1)
    return -sg(advantage) * (token_logp - correction)


cases = []
key = jax.random.PRNGKey(0)
for i, (v, k, advantage) in enumerate([(12, 12, 1.0), (12, 5, 1.0), (12, 3, -0.5), (6, 4, 0.25), (6, 6, -1.0)]):
    a, b, c, key = jax.random.split(key, 4)
    logits = jax.random.normal(a, (v,))
    samp = jax.nn.log_softmax(logits + 0.5 * jax.random.normal(b, (v,)))
    q_head, ids = jax.lax.top_k(samp, k)
    token = int(jax.random.randint(c, (), 0, v))
    fn = lambda x: score_centering_loss(jax.nn.log_softmax(x), q_head, ids, token, advantage)
    value, grad = jax.value_and_grad(fn)(logits)
    cases.append({"logits": logits.tolist(), "sampLogp": samp.tolist(), "k": k, "token": token,
                  "advantage": advantage, "loss": float(value), "grad": grad.tolist()})

out = Path(__file__).resolve().parent.parent / "tests" / "fixtures.json"
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(cases, indent=1) + "\n")
print(f"wrote {len(cases)} cases to {out}")
