#!/bin/zsh
cd "$(dirname "$0")"
python3 serve.py 8765 --open
