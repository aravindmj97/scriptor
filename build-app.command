#!/bin/zsh
# Double-click to rebuild the Mac installer after changing the code.
cd "$(dirname "$0")" || exit 1
[ -s "$HOME/.nvm/nvm.sh" ] && source "$HOME/.nvm/nvm.sh"
npm install && npm run dmg && echo "Done. The installer is in the Scriptor Notes folder, under installers."
