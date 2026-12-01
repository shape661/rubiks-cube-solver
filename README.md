# Rubik's Cube Solver

A Kociemba Two-Phase Algorithm implementation for solving 3x3x3 Rubik's Cubes.

## How it works

This solver uses the Kociemba Two-Phase Algorithm:
- **Phase 1**: Reduces the cube to the G1 subgroup (solving edge orientation, corner orientation, and UD-slice edges)
- Uses precomputed pruning tables for efficient IDA* search

## Usage

```bash
node bot/main.ts
```

The solver reads cube states from `/input` directory and writes solutions to `/output` directory.

## Input Format

Each instance has a `cube.txt` file containing a 54-character facelet string in Kociemba order (U R F D L B).

## Output Format

Each instance has a `moves.txt` file containing the solution as a space-separated move sequence using half-turn metric (U, U2, U', etc.).

## Performance

- Solves typical 18-move scrambles in under 6 seconds per cube
- Solutions are typically 10-12 moves (optimal or near-optimal)