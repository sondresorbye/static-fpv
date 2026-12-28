// MADE BY brand/tool/build.py from brand/tool/brand.src.js and letters.py. Change those and run it again, not this file.
// The brand "Static": colours, logo, symbol, tab icon and the headline letters. No imports, and node can read it (build.mjs).
// How it is used: docs/static.md.
// Colours, by role. The same values are custom properties in brand.css. Canvas code takes them from here.
export const C = {
  tube: '#16141d', // the picture when it is off: page background, dark text on light
  deck: '#221f2c', // sheets and boxes on top of the tube
  panel: '#3b3650', // fields, buttons, rules
  snow: '#e6e3ec', // text, and the one thing to press
  dim: '#b4aec6', // second text
  off: '#928ba8', // locked, not available
  sky: '#b3a3e6', // names on the radio, curves, our own work in the air
  jam: '#f08a98', // lost signal and danger
  foe: '#ff5a3c', // the enemy. Only on maps, markers and lists that belong to a map. Never anything else there
  own: '', // our side, same rule. From MARKS
  goal: '', // the mission: where to go, and the frame round an enemy who is the mission. Same rule. From MARKS
  osd: '#ffffff', // the camera's own letters
};
// The mission and our own side, on every map and marker. This is the one place to change them: USE says which pair the game has.
// Light enough for grass, wood and a grey sky, and drawn with a dark edge because the blue one is weak against a clear sky.
export const MARKS = {
  blue: { goal: '#55c8ff', own: '#a9f0b0' },
  yellow: { goal: '#ffe21c', own: '#5aa2ff' },
};
const USE = 'blue';
export function marks(name = USE) {
  Object.assign(C, MARKS[name]);
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--own', C.own);
}
marks();
export const FONT = {
  body: 'Verdana,"DejaVu Sans",Geneva,sans-serif',
  osd: 'Menlo,Consolas,"DejaVu Sans Mono",monospace',
};

const ORDER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:!?'\"-+/()",
  GLYPH = "810m205 700l63-168h274l63 168h205l-70-168-53-126-170-406h-224l-293 700zm200-533l90 239h-180z|720m451 0h-265h-186v270v140v290h186h284c66 0 137-7 189-52 23-19 39-44 49-71 10-30 12-61 12-92 0-55-9-115-51-155 27-35 32-82 32-125 0-26-1-51-8-75-31-110-143-130-242-130zm0 410c20 0 40-1 57 9 24 14 30 40 30 66 0 23-5 48-26 63-14 10-31 12-48 12h-278v-150zm-6-140h-259v-130h259c46 0 74 16 74 65 0 48-28 65-74 65z|745m745 476h-191c-23 84-94 87-167 88-29 0-58 0-86-3-35-4-69-18-89-49-11-17-17-36-21-56-8-48-8-181 3-227 5-19 13-38 27-53 13-15 29-24 47-30 39-13 146-12 187-6 16 2 32 6 46 14 28 14 45 40 53 70h191c-7-68-33-136-90-178-29-21-62-34-96-42-60-14-123-13-184-13-44 0-89 0-133 5-26 3-52 7-76 15-42 13-81 37-108 71-58 72-58 170-58 257 0 90-4 191 50 269 25 36 62 61 103 77 25 9 50 14 76 18 48 6 97 6 146 6 61 0 124 1 184-13 34-8 67-21 96-42 57-42 83-110 90-178z|750m186 700h314c31 0 62-1 92-8 84-20 138-81 153-166 4-25 5-50 5-76v-200c0-31-1-62-8-92-20-84-81-138-166-153-25-4-50-5-76-5h-314h-186v700zm0-560h308c57 0 74 37 74 89v242c0 52-17 89-74 89h-308z|632m620 0h-434h-186v140v140v140v140v140h186h446v-140h-446v-140h360v-140h-360v-140h434z|600m600 140v-140h-414h-186v140v140v140v280h186v-280h342v-140h-342v-140z|780m775 476h1c0-28 4-56 4-84h-4v-56h-182h-188v140h177c-25 85-106 87-180 88-31 0-62 0-93-3-37-4-74-17-96-49-12-16-18-36-22-56-9-48-9-181 3-227 5-19 14-38 29-53 14-15 32-24 51-30 42-13 164-13 209-5 17 3 34 8 49 16 25 15 42 39 50 67h192c-8-69-36-137-94-178-30-21-64-34-100-42-62-14-127-13-191-13-46 0-93 0-139 5-26 3-53 7-79 15-43 13-83 36-112 71-59 71-60 169-60 257 0 90-4 192 52 269 27 36 65 62 107 77 26 9 53 14 79 18 51 6 101 6 152 6 64 0 129 1 191-13 36-8 70-21 100-42 58-41 86-109 94-178z|745m186 0h-186v280v140v280h186v-280h373v280h186v-280v-140v-280h-186v280h-373z|186m186 0v700h-186v-700z|610m250 709h110c26 0 51-1 76-5 85-15 146-69 166-153 7-30 8-61 8-92v-459h-186v480c0 52-17 89-74 89h-90c-80 0-74-68-74-128h-186c0 32 0 63 5 94 15 85 69 146 153 166 30 7 61 8 92 8z|756m741 0h-212l-343 274v-274h-186v700h186v-226l111-95 247 321h212l-305-452z|575m186 0h-186v560v140h186h389v-140h-389z|900m167 0h-167v700h167v-458l192 276h182l192-276v458h167v-700h-167h-15l-268 386-268-386z|750m0 700h173v-476l369 476h35h173v-700h-173v476l-369-476h-35h-173z|800m400-9c-168 0-352 4-391 207-9 50-9 101-9 152 0 51 0 102 9 152 39 203 223 207 391 207 168 0 352-4 391-207 9-50 9-101 9-152 0-51 0-102-9-152-39-203-223-207-391-207zm0 573c-100 0-194 0-210-123-5-30-4-61-4-91 0-30-1-61 4-91 16-123 110-123 210-123 100 0 194 0 210 123 5 30 4 61 4 91 0 30 1 61-4 91-16 123-110 123-210 123z|680m430 490c31 0 62-1 92-8 84-19 138-78 153-162 4-25 5-50 5-75 0-25-1-50-5-75-15-84-69-143-153-162-30-7-61-8-92-8h-244h-186v490v210h186v-210zm-6-140h-238v-210h238c77 0 74 62 74 121 0 52-17 89-74 89z|824m613 692l6 8h205l-75-96c19-27 32-57 39-90 13-54 12-109 12-164 0-59 1-119-15-176-34-126-136-169-256-180-43-3-86-3-129-3-95 0-203-3-287 48-38 23-68 57-86 99-10 23-16 47-20 72-7 46-7 93-7 140 0 43 0 85 5 128 4 24 9 49 17 72 14 38 37 71 69 96 79 62 188 63 284 63 79 0 161 4 238-17zm-1-263l-7-9h-205l108 137c-45 10-177 10-221-1-21-5-40-13-56-27-16-13-27-31-33-51-5-14-8-29-9-44-5-46-6-154 5-197 4-20 13-40 26-56 16-17 37-29 59-35 50-14 201-14 249 2 23 8 43 21 57 40 10 14 17 31 21 49 9 37 8 75 8 113 0 26 0 53-2 79z|721m460 0h-274h-186v490v210h186v-210h134l197 210h204l-199-213c141-20 188-108 188-242 0-25-1-50-5-75-15-84-69-143-153-162-30-7-61-8-92-8zm-6 350h-268v-210h268c57 0 74 37 74 89 0 59 3 121-74 121z|700m186 490h-186c0 53 1 109 40 151 24 26 58 41 92 50 70 20 145 18 218 18 61 0 123 1 184-10 30-5 60-14 87-29 25-13 46-32 59-58 8-13 12-29 15-44 7-37 7-111 2-148-3-15-7-30-13-44-12-26-31-46-54-61-53-32-119-39-179-42-34-1-67-1-101-1-39 0-116 4-145-25-9-8-12-18-13-29-2-20-3-49 10-65 10-10 24-16 37-19 42-10 174-10 217-1 14 3 29 8 39 18 16 15 14 39 13 59h186c1-54 2-112-39-154-24-25-57-39-90-48-70-19-144-17-215-17-64 0-129-1-192 12-32 6-65 16-92 35-52 36-60 89-60 148-1 41-3 85 15 122 50 105 221 99 318 99 44 0 116-5 153 20 13 9 20 23 21 39 3 24 4 62-12 80-11 11-27 17-42 20-42 10-170 10-213 2-14-3-29-8-41-17-19-15-19-39-19-61z|670m670 140v-140h-242h-186h-242v140h242v560h186v-560z|740m0 459c0 31 1 62 8 92 20 84 81 138 166 153 25 4 50 5 76 5h240c26 0 51-1 76-5 85-15 146-69 166-153 7-30 8-61 8-92v-459h-186v480c0 52-17 89-74 89h-220c-57 0-74-37-74-89v-480h-186z|800m0 0h205l195 533 195-533h205l-288 700h-224z|1130m208 700h194l163-453 163 453h194l208-700h-171l-134 514-175-504 4-10h-7h-164h-7l4 10-175 504-134-514h-171z|800m788 0h-223l-169 209-173-209h-223l285 346-285 354h223l175-217 179 217h223l-291-354z|770m770 0h-205l-180 290-180-290h-205l292 402v298h186v-298z|690m690 0h-690v140h425l-424 420h-1v1v139h690v-140h-425l424-420h1v-1z|720m360-9c-47 0-94 0-140 6-126 18-195 87-214 213-6 47-6 93-6 140 0 47 0 93 6 140 19 126 88 195 214 213 46 6 93 6 140 6 47 0 94 0 140-6 126-18 195-87 214-213 6-47 6-93 6-140 0-47 0-93-6-140-19-126-88-195-214-213-46-6-93-6-140-6zm0 573c-29 0-58 0-86-6-94-23-88-131-88-208 0-77-6-185 88-208 28-6 57-6 86-6 29 0 58 0 86 6 94 23 88 131 88 208 0 77 6 185-88 208-28 6-57 6-86 6z|390m0 133v157l204-104v514h186v-700h-184h-2v1z|684m6 210h186c-1-20-3-44 12-59 10-10 25-15 39-18 41-9 169-9 209 1 13 3 27 9 36 19 13 16 12 45 10 65-1 13-6 26-17 34-34 25-106 20-147 20-100 0-269-5-318 104-22 48-16 131-16 184v140h186h494v-140h-494v-40h1c-3-23-4-67 12-85 62-69 384 32 466-120 12-21 17-45 18-69 4-45 5-116-14-156-16-34-46-57-81-71-28-12-58-18-88-22-51-6-103-6-155-6-70 0-143-2-212 17-35 10-71 26-95 55-34 41-33 96-32 147z|690m6 210h186c-1-20-3-44 12-59 10-10 25-15 39-18 39-9 154-9 194-2 14 2 28 5 40 13 8 5 14 11 17 19 6 15 6 54 1 70-2 6-6 12-12 17-22 19-61 20-88 21-46 2-125 4-167-9v12v131v12c38-13 120-10 163-9 31 1 69 1 94 22 8 6 13 13 16 22 5 19 5 65-3 82-4 9-11 17-19 22-12 7-25 10-39 13-41 7-161 7-201-3-13-3-27-8-37-18-16-15-16-37-16-58h-186c0 53 1 109 39 151 24 25 57 41 91 50 69 20 143 18 215 18 72 0 146 2 215-18 34-9 67-25 91-50 40-43 39-103 39-158 0-50-3-106-41-145 33-36 35-86 35-132 0-50 1-103-32-143-22-26-53-42-84-52-26-8-53-12-79-15-48-5-96-5-144-5-70 0-143-2-212 17-33 9-65 23-89 48-40 42-39 100-38 154z|770m402 0l-402 385v49v1v139h462v126h186v-126h122v-140h-122v-434h-177h-9zm60 137v297h-253z|684m6 490h186c-1 20-3 44 12 59 10 10 25 15 39 18 41 9 169 9 209-1 13-3 27-9 36-19 13-16 12-45 10-65-1-13-6-26-17-34-34-25-106-20-147-20-100 0-269 5-318-104-22-48-16-131-16-184v-140h186h494v140h-494v40h1c-3 23-4 67 12 85 62 69 384-32 466 120 12 21 17 45 18 69 4 45 5 116-14 156-16 34-46 57-81 71-28 12-58 18-88 22-51 6-103 6-155 6-70 0-143 2-212-17-35-10-71-26-95-55-34-41-33-96-32-147z|710m0 350v144c0 53 2 108 40 148 25 26 59 40 93 49 72 20 148 18 222 18 74 0 150 2 222-18 34-9 68-23 93-49 35-36 40-86 40-134 0-45 2-93-20-133-56-102-235-95-335-95-56 0-113 0-168 7 2-40 6-86 35-116 11-13 27-22 43-27 35-10 126-10 162-4 12 2 24 5 35 11 24 12 40 34 49 59h193c-10-63-32-124-84-164-27-21-58-34-91-42-57-14-116-13-174-13-42 0-84 0-126 5-25 3-49 7-72 15-40 14-77 37-102 71-58 75-55 178-55 268zm518 112c-5 31-18 62-45 81-12 8-26 13-40 16-35 7-127 7-162-1-14-4-28-10-39-19-26-21-36-52-41-83 6-15 20-24 35-29 42-15 172-14 219-8 14 1 29 4 43 9 16 7 29 17 33 34z|660m660 0h-660v140h440l-282 560h220l282-553v-7z|710m46 334c-43 43-46 92-46 149 0 56 0 115 40 158 25 26 59 41 93 50 72 20 148 18 222 18 74 0 150 2 222-18 34-9 68-24 93-50 35-38 40-88 40-137 0-63 2-122-46-170 33-43 31-97 31-148 0-46-5-95-39-130-23-25-56-39-89-48-68-19-141-17-212-17-71 0-144-2-212 17-33 9-66 23-89 48-38 39-39 93-39 143 0 48 1 96 31 135zm309 239c-43 0-141 6-163-39-7-13-6-29-6-44 0-14-1-30 6-44 22-45 120-39 163-39 43 0 141-6 163 39 7 14 6 30 6 44 0 15 1 31-6 44-22 45-120 39-163 39zm0-301c-38 0-129 5-149-34-6-12-5-26-5-39 0-13-1-26 5-38 20-40 111-34 149-34 38 0 129-6 149 34 6 12 5 25 5 38 0 13 1 27-5 39-20 39-111 34-149 34z|710m710 350v-144c0-53-2-108-40-148-25-26-59-40-93-49-72-20-148-18-222-18-74 0-150-2-222 18-34 9-68 23-93 49-35 36-40 86-40 134 0 45-2 93 20 133 56 102 235 95 335 95 56 0 113 0 168-7-2 40-6 86-35 116-11 13-27 22-43 27-35 10-126 10-162 4-12-2-24-5-35-11-24-12-40-34-49-59h-193c10 63 32 124 84 164 27 21 58 34 91 42 57 14 116 13 174 13 42 0 84 0 126-5 25-3 49-7 72-15 40-14 77-37 102-71 58-75 55-178 55-268zm-518-112c5-31 18-62 45-81 12-8 26-13 40-16 35-7 127-7 162 1 14 4 28 10 39 19 26 21 36 52 41 83-6 15-20 24-35 29-42 15-172 14-219 8-14-1-29-4-43-9-16-7-29-17-33-34z|182m182 532v168h-182v-168z|182m182 532h-182v168h53l-42 118h97l69-118h5v-9z|182m0 170v168h182v-168zm0 362v168h182v-168z|194m28 462h138l28-462h-194zm-22 70v168h182v-168z|679m0 210h186c0-20-3-44 13-59 10-10 24-15 38-18 39-9 154-9 194-2 14 2 29 5 41 13 7 5 13 11 17 19 6 16 6 59-2 75-4 8-11 14-19 18-34 19-90 16-129 16h-93v1v134v59h186v-60c67-3 150-10 202-57 16-15 28-34 35-55 15-44 14-154-3-197-9-24-26-44-47-59-27-19-58-29-90-35-62-13-126-12-190-12-70 0-143-2-211 17-33 9-66 23-89 48-40 42-39 100-39 154zm247 490h183v-168h-183z|171m0 0h171l-30 238h-111z|417m275 238h112l30-238h-171zm-245 0h111l30-238h-171z|340m340 286v128h-340v-128z|520m520 413v-126h-182v-192h-156v192h-182v126h182v192h156v-192z|467m290 0h177l-290 700h-177z|285m285 759v-100c-105-48-114-210-114-309 0-99 9-260 114-309v-100c-156 13-245 117-274 266-9 47-11 95-11 143 0 48 2 96 11 143 29 149 118 253 274 266z|285m0 759v-100c105-48 114-210 114-309 0-99-9-260-114-309v-100c156 13 245 117 274 266 9 47 11 95 11 143 0 48-2 96-11 143-29 149-118 253-274 266z".split('|').map((s) => [parseInt(s), s.slice(s.indexOf('m'))]),
  // how far from one letter to the next, for every pair: one character each
  KERN = "UUEUUUEUUAUUUUEUEUE-L/3T*UF1UEEFH-GAUUUS/22//UFUEe\\eee\\eeVeeee\\e\\eYNbFJF@T\\P\\VV\\_N^XUUU_PIITTF]O=XTXXXTXXVXXXXTXTXUQV>C93QTVVUVVVQVVSSVQUMM77=SBHh^hhh^hhVhhhh^h^h[ReHLHCT_V_UV_aR`ZTTVaUMMVVH_RUZQZZZQZZSZZZZPZPZURWQQUQVQRVUVTURUQVVVTQRR99URV2VOVVVOVV5VVVVNVNVSVVUUUUVOVSS>VOVPU22>VUVV>>2MV?_V___V__U____V_V_SO\\?D@:OVTVSVVXOXTQQTXSKKVV?VIUoeoooeooVooooeoeobVlUUUU[fVfYVfhVgaVVZhVVVVVUfYUoeoooeooVooooeoeobVlUUUU[fVfYVfhVgaVVZhVVVVVUfYLlblllbllVllllblbl_ViUUUUXcVcVVceVd^TTWeVVVVVLcVTUDUUUDUU:UUUUDUDUAOOOOTNUE0U>;OGOF@UUUS3OO,,TEUUVOVVVOVVSVVVVNVNVU,S-2U(VO/VUVSU,UOVVVT-00,,UMVUoeoooeooVooooeoeobVlUUUU[fVfYVfhVgaVVZhVVVVVUfYUoeoooeooVooooeoeobVlUUUU[fVfYVfhVgaVVZhVVVVVUfYEe\\eee[eeUeeee[e[eXNbEJE@Q\\V\\SV\\^N^WQQV^SKKVVE\\O;[U[[[U[[A[[[[U[U[TSX@E<7SUVTTOVUSTV;;VTUMMVV;UETaXaaaXaaMaaaaXaXaUF_BFT=UYNYLNY[FZTUUU[KDDNNTYUT^U^^^T^^A^^^^T^T^QO[>CT9UURUPKUWOWRUUUWRJJRRTUUEcZcccZccVccccZcZcWS`DHD>UZT[VV[]S\\VVVV]TNNUUE[N-VOVVVOVV0VVVVNVNVSVVUUUUVOVSS3VOVPU--9VUVV,,-MVLlblllbllVllllblbl_ViUUUUXcVcVVceVd^TTWeVVVVVLcV/UFUUUEUU2UUUUEUEUDUUUUTTUFEFD5UHUHE//@UFUU00/FU3UJUUUJUU6UUUUJUJUGUUUUTTUJIJG9UMULI33FUIUU::4KUTUEUUUEUU7UUUUDUDUAQQPPTPUE1U;5QHQGAUUUS9QQ--TFU*U@UUU@UU-UUUU@U@U=UUTTTTUA8A=0UCUB>))5U?UU((*AUU[Q[[[Q[[S[[[[Q[Q[UVXUUUUVRVVUVVUVUUVVVVUVV99URVFf\\fff\\ffUffff\\f\\fYOcFJFAR]V]TV]_O^XQQV_TKKVVF]PUoeoooeooVooooeoeobVlUUUU[fVfYVfhVgaVVZhVVVVVUfYTaXaaaXaaRaaaaXaXaUU^FIS?UXVXTTX[UZVTTV[VPPTTTYTIi_iii_iiViiii_i_i\\SfIMIDU`T`VV`bSa[VVVbTNNUUI`SEVUVVVUVVVVVVVUVUVV2V485/VU6VVVTV2VTVVVT46622EU>FaXaaaXaaVaaaaXaXaVT^TTSSUXTXVVX[TZTVVV[TTTTTFYTEaXaaaXaaVaaaaWaWaVO^AFB<UXTXVVX[OZTVVVZTKKTTEYK6VOVVVOVV9VVVVNVNVSVVUUUUVOVSS<VOVPU66TVUVV@@6MVGg^ggg^ggVgggg^g^g[PdHLHBU^Q^VV^aP`ZVVVaQKKUUH_QHh_hhh^hhUhhhh^h^h[UeHMICU_V_TV_aUa[QQVaVOOVVH_RUVQVVVQVVTVVVVQVQVV-T/3U*VQ1VVVTV-VQVVVT/11--UOVUVQVVVQVVTVVVVQVQVV-T/3U*VQ1VVVTV-VQVVVT/11--UOVUZVZZZVZZTZZZZVZVZV9X@FU6VVVVVVVV9VVVVVTVOOVVUVVSh_hhh^hhRhhhh^h^h[VeUUUUV_S_TT_aVa[TTTaSVVPPS_V8XUXXXUXX;XXXXUXUXTUVFI=>UUVTT>VUUQV88VRVPPTT8TG2VKVVVKVV4VVVVKVKVNVVUUUUVKPNN8VKVKO11OVPUU002JV1UKUUUKUU4UUUUKUKUNUUUUTUUKPNN7UKUKO11OUOUU002JU/VVVVVVVV0VVVVVVVVR,V0:.(9VVU8VUV,UT--VP-00VV0V7/VVVVVVVV0VVVVVVVVR,V0:.(9VVU8VUV,UT--VP-00VV0V7/UEUUUEUU2UUUUEUEUDUUUUTTUFEFD5UHUGE//@UFUU00/FUUYOYYYOYYAYYYYOYOYLVVUUUUVP<VF?VRVQKVVVVGVV77UPVFf]fff\\ffUffff\\f\\fYMcFKGAR]U]RV]_M_YOOV_RJJVVF]P",
  SPACE = 430,
  TORN = "m2980 392h186c-2-56-6-149 21-198 12-21 31-37 54-46 13-5 26-7 39-9 38-5 124-5 161 2 16 3 32 8 46 16 24 15 39 40 46 67h192c-8-68-34-136-91-178-28-21-61-34-96-42-60-14-122-13-184-13-48 0-97 0-145 6-26 4-52 9-76 18-42 16-78 41-104 77-58 83-50 204-49 300zm744 88h-192l-5 14h195zm-217 34h202l3-14h-197zm-43 39h243l4-11h-224c-8 5-15 8-23 11zm24-17h217l3-14h-206c-4 5-8 9-14 14zm217 24h-270l-20 2-49 2-66-1-26-3h-270c19 50 56 91 104 114 28 14 58 22 88 27 52 8 105 8 158 8 53 0 107 0 159-8 30-5 60-13 87-27 48-23 86-64 105-114zm-575-150h186v-11h-186zm133 6h-187l1 14h187zm-41 127l-224-1 3 11h243c-7-3-15-6-22-10zm-188-105l1 14h188l-2-14zm156 84h-206l3 14h217c-5-5-10-9-14-14zm-187-64l1 14h191l-3-14zm172 42h-196l2 14h202zm-191-20l2 14h195l-5-14zm69-70v-11h-186v11zm-239 20h186v-14h-186zm-44 22h186v-14h-186zm-32 20h186v-14h-186zm-21 81h186v-11h-186zm0-161h186v-392h-186zm186 308v-140h-186v140zm0-206v-14h-186v14zm-194 42h186v-14h-186zm-1-22h186v-14h-186zm-20-374v-140h-242h-186h-242v140h242v252h186v-252zm-92 259h-186v11h186zm-53 17h-186v14h186zm-44 22h-186v14h186zm-218 20v14h186v-14zm165 102h-186v140h186zm0-18h-186v11h186zm0-62h-186v14h186zm-8 42h-186v14h186zm-1-22h-186v14h186zm-861-101l-4 11h567l-5-11h-192l3 7h-179l2-7zm277 161l53 140h204l-58-140zm-343-130h584l-6-14h-572zm-53 22h602l-6-14h-590zm393 101h199l-5-11h-198zm-434-81h619l-6-14h-607zm418 60l1 4h198l-6-14h-660l-6 14h197l2-4zm190-38l-6-14h-625l-6 14zm-655 20h654l-6-14h-642zm448-514h-223l-165 392h192l84-225 85 225h191zm-253 542h-198l-4 11h198zm-6 18h-199l-59 140h205zm-166-420v-140h-242h-186h-242v140h242v252h186v-252zm-92 259h-186v11h186zm-53 17h-186v14h186zm-44 22h-186v14h186zm-32 20h-186v14h186zm-21 102h-186v140h186zm0-18h-186v11h186zm0-62h-186v14h186zm-8 42h-186v14h186zm-187-22v14h186v-14zm-376-90h266l-3-11h-516c65 10 130 8 195 8 19 0 39 3 58 3zm13 20h202l-2-14h-228c10 3 20 8 28 14zm160 22l-1-14h-196c4 4 6 8 8 14zm-32 20v-14h-187l1 14zm-206 22h186v-14h-186zm185 48h-196c-3 5-7 8-11 11h206zm-478 18h-218c8 45 27 80 67 105 29 18 63 28 96 34 61 11 123 10 184 10 65 0 131 1 195-12 30-6 59-16 85-32 39-24 59-59 67-104l-218-1-9 4c-9 2-18 4-27 6-28 3-55 3-83 3-32 0-65 1-97-3-9-1-19-2-28-5zm-80-168h549c-11-36-37-64-69-82-58-32-128-36-193-38h-67c-41 0-117 4-151-20-12-9-17-22-18-37-1-19-4-46 10-62 10-10 24-16 37-19 42-10 174-10 217-1 14 3 29 8 39 18 16 15 14 39 13 59h186c1-54 2-112-39-154-24-25-57-39-90-48-70-19-144-17-215-17-71 0-145-2-215 17-33 9-66 23-90 48-36 37-39 88-39 137 0 34-1 69 10 101 15 46 53 74 97 90zm550 130h-187c-1 4-3 9-5 14h192zm-187-8h187v-14h-186zm-502 39h206c-4-3-8-6-11-10l-196-1zm184-59v-4h-186v4zm-194 28l1 14h191c-2-5-4-10-5-14zm185-22h-186v14h187z",
  SYMBOL = [["-6 -234 1268 1268", "m352 79h896c-27-31-63-49-102-60-71-19-146-18-218-19h-144c-78 0-157-2-236 5-31 2-63 6-94 14-39 11-75 29-102 60zm803 24h-930c-15 24-22 51-27 79h984c-5-28-12-55-27-79zm-45 103h-990c-3 26-4 53-5 79h1000c-1-26-2-53-5-79zm-48 103h-1000v78l1000 1zm-1034 182h1000v-78l-1000-1zm-15 103h990c3-26 4-53 5-79h-1000c1 26 2 53 5 79zm22 103h930c15-24 22-51 27-79h-984c5 28 12 55 27 79zm913 24h-896c27 31 63 49 102 60 31 8 63 12 94 14 79 7 158 5 236 5h144c72-1 147 0 218-19 39-11 75-29 102-60z"], ["-9 -232 1264 1264", "m316 100h928c-23-37-60-61-100-75-36-12-74-17-112-20-79-7-158-5-236-5h-144c-72 1-147 0-218 19-47 13-92 38-118 81zm816 40h-964c-10 33-14 66-16 100h996c-2-34-6-67-16-100zm-63 140h-998l-1 100h1000zm-1046 240h998l1-100h-1000zm-5 140h964c10-33 14-66 16-100h-996c2 34 6 67 16 100zm946 40h-928c26 43 71 68 118 81 71 19 146 18 218 19h144c78 0 157 2 236-5 38-3 76-8 112-20 40-14 77-38 100-75z"], ["-2 -232 1265 1265", "m275 150h970c-15-49-41-86-87-111-34-17-71-25-109-30-91-13-196-9-289-9-90 0-181-3-271 6-37 4-75 11-110 25-56 24-87 62-104 119zm831 66h-992c-4 51-4 101-4 151h1000c0-50 0-100-4-151zm-1077 368h992c4-51 4-101 4-151h-1000c0 50 0 100 4 151zm956 66h-970c15 49 41 86 87 111 34 17 71 25 109 30 91 13 196 9 289 9 90 0 181 3 271-6 37-4 75-11 110-25 56-24 87-62 104-119z"]];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// only what the alphabet has: capitals without accents, straight quotes, "and" for &
const plain = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s*&\s*/g, ' and ')
    .toUpperCase()
    .trim();

// One word as a path. Cap height 700, baseline at y 700. air: extra space between the letters.
export function letters(word, air = 0) {
  let x = 0,
    d = '',
    p = -1,
    w = 0;
  for (const c of plain(word)) {
    if (c === ' ') {
      x = w + SPACE;
      p = -1;
      continue;
    }
    const i = ORDER.indexOf(c);
    if (i < 0) return null;
    if (p >= 0) x += GLYPH[p][0] + (KERN.charCodeAt(p * ORDER.length + i) - 40) * 3 + -108 + air;
    d += `M${x} 0${GLYPH[i][1]}`;
    w = x + GLYPH[i][0];
    p = i;
  }
  return { d, w };
}

// A headline as HTML. The font size is the height of the capitals, the colour is the text colour. Every word is a drawing of its
// own, so a long name wraps like text. The words themselves are there too, for screen readers and for the tests.
export function headline(text, { air = 22 } = {}) {
  const words = plain(text)
    .split(/\s+/)
    .map((w) => letters(w, air));
  if (!text || words.includes(null)) return `<span class="hl-t">${esc(text)}</span>`; // a mark we do not have: plain text
  const em = (v) => +(v / 700).toFixed(3) + 'em';
  return (
    `<span class="hl"><span class="sr">${esc(text)}</span>` +
    words.map((l) => `<svg aria-hidden="true" viewBox="0 0 ${l.w} 700" style="width:${em(l.w)};height:1em"><path d="${l.d}"/></svg>`).join('') +
    '</span>'
  );
}
// Puts a headline in an element, only when the text is a new one.
export function setHead(el, text) {
  if (el.dataset.hl === text) return;
  el.dataset.hl = text;
  el.innerHTML = headline(text);
}
// Turns the text of h1 and h2 in a page into lettering. data-plain leaves one alone (whole sentences).
export function dress(root = document) {
  for (const e of root.querySelectorAll('h2:not([data-plain]):not([data-hl])')) if (e.textContent.trim()) setHead(e, e.textContent.trim());
}

// The word STATIC with the torn zone, standing still.
export const logo = ({ title = 'Static', cls = 'logo' } = {}) =>
  `<svg class="${cls}" role="img" aria-label="${esc(title)}" viewBox="-15 -15 3746 730"><path fill="currentColor" d="${TORN}"/></svg>`;
// The symbol. It is drawn three times: eight lines, six lines up to 40 px, four lines up to 22 px.
export function symbol(px = 64, { title = '', cls = 'symbol', fill = 'currentColor' } = {}) {
  const [box, d] = SYMBOL[px > 40 ? 0 : px > 22 ? 1 : 2];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" ${title ? `role="img" aria-label="${esc(title)}"` : 'aria-hidden="true"'} width="${px}" height="${px}" viewBox="${box}"><path fill="${fill}" d="${d}"/></svg>`;
}
// Tab icon, as an address for <link rel="icon">. Dark on a light tab, light on a dark one.
export const favicon = () =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL[2][0]}"><style>path{fill:${C.tube}}@media(prefers-color-scheme:dark){path{fill:${C.snow}}}</style><path d="${SYMBOL[2][1]}"/></svg>`,
  );

// The signal of a flight as a curve, for the report. v: values from 0 to 1, evenly spaced. lost: the picture was lost at the end.
export function signalCurve(v, { lost = false, title = 'Signal' } = {}) {
  const n = Math.max(1, v.length - 1),
    X = (i) => ((i / n) * (lost ? 378 : 400)).toFixed(1),
    Y = (q) => (106 - Math.min(1, Math.max(0, q)) * 100).toFixed(1),
    line = (c, d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="curve" role="img" aria-label="${esc(title)}" viewBox="0 0 400 110" preserveAspectRatio="none"><path d="M0 109H400" stroke="#6a6286" vector-effect="non-scaling-stroke"/>${line(C.sky, 'M' + v.map((q, i) => X(i) + ' ' + Y(q)).join('L'))}${lost ? line(C.jam, `M378 ${Y(v[v.length - 1])}V109`) : ''}</svg>`;
}

// The logo that loses its hold: at rest for nine seconds, then sync slips for one. Between the slips nothing runs at all, only a
// timer. It waits while the page or the logo is out of sight, and stands still for people who have asked for less motion.
// o.slip(b): called with 0 to 1 while it slips and with 0 at the end, for a reading beside it. Returns {slip, stop}.
export function liveLogo(canvas, { every = 10000, len = 1000, color = C.snow, slip = null, title = 'Static' } = {}) {
  const X = -15,
    Y = -15,
    W = 4060, // the logo with room for the lines that slide out
    H = 730,
    path = new Path2D(letters('STATIC').d),
    off = document.createElement('canvas'),
    g = canvas.getContext('2d'),
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  let k = 0,
    wide = 0,
    timer = 0,
    raf = 0,
    seen = true,
    dead = false;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title);
  canvas.style.aspectRatio = W + '/' + H;
  const size = () => {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!w || w === wide) return;
    wide = w;
    k = w / W;
    canvas.width = off.width = w;
    canvas.height = off.height = Math.round(H * k);
    const o = off.getContext('2d');
    o.scale(k, k);
    o.translate(-X, -Y);
    o.fillStyle = color;
    o.fill(path);
    draw(0);
  };
  // b 0: as in the logo. Up to 1: the zone grows upward and the lines shake
  const draw = (b) => {
    const w = canvas.width,
      h = canvas.height,
      y0 = 392 - b * 330,
      y1 = 560 + b * 150,
      n = Math.round((y1 - y0) / 21),
      r = (y1 - y0) / n,
      // from y a to y z, moved dx. Drawn on whole pixels, or the edges go grey
      row = (a, z, dx) => {
        a = Math.max(0, (a - Y) * k);
        z = Math.min(h, (z - Y) * k);
        if (z > a) g.drawImage(off, 0, a, w, z - a, dx * k, a, w, z - a);
      };
    g.clearRect(0, 0, w, h);
    row(Y, y0, 0);
    row(y1, H, 0);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      row(y0 + i * r + 3.5, y0 + (i + 1) * r - 3.5, (150 + b * 110) * (1 - u) ** 2.2 - 24 * Math.sin(u * Math.PI) + (b ? (Math.random() - 0.5) * 90 * b : 0));
    }
  };
  const wait = () => {
      clearTimeout(timer);
      if (!dead && seen && !document.hidden && !calm.matches) timer = setTimeout(go, every - len);
    },
    rest = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (k) draw(0);
      slip && slip(0);
      wait();
    },
    go = () => {
      clearTimeout(timer);
      if (raf || dead || !k) return;
      let t0 = 0,
        last = 0;
      const f = (t) => {
        t0 ||= t;
        if (t - t0 >= len || document.hidden || !seen) return rest();
        raf = requestAnimationFrame(f);
        if (t - last < 48) return; // twenty pictures a second, like the camera
        last = t;
        const b = Math.sin(((t - t0) / len) * Math.PI);
        draw(b);
        slip && slip(b);
      };
      raf = requestAnimationFrame(f);
    },
    ro = new ResizeObserver(size),
    io = new IntersectionObserver((e) => {
      seen = e[e.length - 1].isIntersecting;
      rest();
    }),
    vis = () => rest();
  size();
  ro.observe(canvas);
  io.observe(canvas);
  document.addEventListener('visibilitychange', vis);
  calm.addEventListener('change', vis);
  return {
    slip: go,
    draw, // one still picture, for tests
    stop() {
      dead = true;
      rest();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      calm.removeEventListener('change', vis);
    },
  };
}
