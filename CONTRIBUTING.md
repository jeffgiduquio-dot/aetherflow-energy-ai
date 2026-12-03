# Contributing to AetherFlow

Thank you for helping advance thermodynamic, energy-harvesting, and web-anatomy-inspired AI! Every core module, curriculum tier, physics kernel, and studio visualization in AetherFlow is open-source under the MIT License.

## Ways to Contribute

1. **Submit a Community Exergy Module (`src/data/communityModules.json`)**
   - Build and test a harvesting/routing preset in the interactive **Community Hub** or locally via `sdk_python.aether_gate`.
   - Ensure your module conforms to the schema:
     ```json
     {
       "id": "kebab-case-id",
       "name": "Human-Readable Module Name",
       "author": "Your Name",
       "handle": "@yourhandle",
       "category": "harvest | recycle | surprise-gate | grid-arbitrage",
       "targetDomain": "llm-inference | edge-vision | agent-orchestration | simulation",
       "surpriseThreshold": 0.28,
       "recycleRatio": 0.72,
       "harvestWeight": 0.65,
       "estimatedSavingsPct": 71.4,
       "description": "Concise explanation of the physical/web-render insight.",
       "license": "MIT"
     }
     ```
   - Validate your contribution with the AetherFlow Manager Agent:
     ```bash
     python -m aether_manager_agent.cli reward --input src/data/communityModules.json
     ```

2. **Improve the Physics Engine or Python/TS SDK**
   - Keep `src/engine/*` (TypeScript) and `sdk_python/aether_gate/*` (zero-dependency Python) strictly aligned.
   - Maintain symplectic Störmer-Verlet energy drift `< 1e-3` over 500 unforced steps (`R = 0, u = 0`).
   - Maintain `>= 65%` net energy savings vs. the naive dense AI baseline under the deterministic benchmark.

3. **Expand the Curriculum & Research Atlas**
   - Cite verifiable DOIs, arXiv IDs, ISBNs, or open-source repositories.
   - Keep `public/llms.txt` synchronized so autonomous AI agents can ingest updates in one pass.

## Local Verification Gate

Before opening a pull request, run the full verification suite:

```bash
npm run build
npx vitest run
python -m unittest discover -s sdk_python/aether_gate -p "test_*.py"
python -m unittest discover -s aether_manager_agent/tests -p "test_*.py"
python -m aether_manager_agent.cli run-cycle
```

## Security & Privacy Rules

- Never commit `.env` files, API keys, private tokens, or local credential stores.
- Never use unsafe HTML injection (`dangerouslySetInnerHTML`) in frontend components.
- Keep all client-side Gemini API key usage ephemeral in memory only.
