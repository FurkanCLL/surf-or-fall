# Surf or Fall contributor guide

- Keep all project files, UI, documentation, and comments in English. Write short human comments explaining new logic, especially the physics, geometry, and browser lifecycle.
- Never read, print, change, stage, or commit .env or .env.local. Keep the game free of secrets. Use explicit file paths when staging. Commit and push do not require a separate confirmation from the owner.
- Work in this directory. Keep authored content deterministic and local. Use original artwork, geometry and sounds.
- Read ROADMAP.md and DECISION.md before changing the architecture. Record consequential changes and update the status and test notes for handoffs.
- Keep browser APIs out of the simulation. View must run hands-free across the entire playlist without scoring. Play requires timed jumps, with forgiving recovery. Test keyboard and touch equally.
- Preserve the full-screen landscape and spare interface. Keep settings, help and map browsing out of the run HUD.
- Before a handoff, run npm test and npm run build. Check the actual game in a browser after visual, control or camera changes. Report the scope of any unverified behavior.
