set -e
cd /home/user/Tiry/schulung-vdv-2027
export NODE_PATH=$(npm root -g)
node tools/sprechtexte.js
python3 tools/stimme.py
node tools/plan.js
python3 tools/ton.py
node tools/render.js 1 30 build/frames30 4
python3 tools/fertig.py build/frames30 30 VDV-Konfigurator-2027_Schulung_1080p
echo ALLES_FERTIG
