export interface SubtitleItem {
  id: string;
  scene: number;
  speaker: 'narrator' | 'phone' | 'aarav_possessed';
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  text: string;
  emphasis: string[];
}

export const SUBTITLES: SubtitleItem[] = [
  {
    "id": "s01_narr",
    "scene": 1,
    "speaker": "narrator",
    "startSec": 0.3,
    "endSec": 4.188,
    "startFrame": 9,
    "endFrame": 126,
    "text": "Raat 11:47 par Aarav ko apne hi number se call aaya.",
    "emphasis": [
      "11:47",
      "apne",
      "hi",
      "number"
    ]
  },
  {
    "id": "s02",
    "scene": 2,
    "speaker": "phone",
    "startSec": 5.45,
    "endSec": 9.605,
    "startFrame": 164,
    "endFrame": 288,
    "text": "Main kal ka Aarav hoon. Kal isi waqt light band mat karna.",
    "emphasis": [
      "kal",
      "light",
      "band",
      "mat",
      "karna."
    ]
  },
  {
    "id": "s03_narr",
    "scene": 3,
    "speaker": "narrator",
    "startSec": 10.25,
    "endSec": 14.589,
    "startFrame": 308,
    "endFrame": 438,
    "text": "Uski awaaz bilkul Aarav jaisi thi. Bas saans kisi aur ki thi.",
    "emphasis": [
      "saans",
      "kisi",
      "aur"
    ]
  },
  {
    "id": "s04_narr",
    "scene": 4,
    "speaker": "narrator",
    "startSec": 15.35,
    "endSec": 19.279,
    "startFrame": 460,
    "endFrame": 578,
    "text": "Agle din, 11:46 par, kamre ki light jhapakne lagi.",
    "emphasis": [
      "11:46",
      "light",
      "jhapakne"
    ]
  },
  {
    "id": "s05_narr",
    "scene": 5,
    "speaker": "narrator",
    "startSec": 21.15,
    "endSec": 23.959,
    "startFrame": 634,
    "endFrame": 719,
    "text": "Andhere mein deewar par bana saaya gaayab ho gaya.",
    "emphasis": [
      "saaya",
      "gaayab"
    ]
  },
  {
    "id": "s06_narr",
    "scene": 6,
    "speaker": "narrator",
    "startSec": 25.45,
    "endSec": 29.038,
    "startFrame": 764,
    "endFrame": 871,
    "text": "Darr ke maare Aarav ne turant emergency lamp jala diya.",
    "emphasis": [
      "emergency",
      "lamp"
    ]
  },
  {
    "id": "s07_narr",
    "scene": 7,
    "speaker": "narrator",
    "startSec": 30.25,
    "endSec": 34.753,
    "startFrame": 908,
    "endFrame": 1043,
    "text": "Woh bilkul sthir tha... lekin uska saaya hil raha tha.",
    "emphasis": [
      "sthir",
      "saaya",
      "hil"
    ]
  },
  {
    "id": "s08_narr",
    "scene": 8,
    "speaker": "narrator",
    "startSec": 35.3,
    "endSec": 39.449,
    "startFrame": 1059,
    "endFrame": 1183,
    "text": "Usne switch band karna chaha. Uska haath ruk gaya.",
    "emphasis": [
      "haath",
      "ruk",
      "gaya."
    ]
  },
  {
    "id": "s09_narr",
    "scene": 9,
    "speaker": "narrator",
    "startSec": 40.3,
    "endSec": 44.782,
    "startFrame": 1209,
    "endFrame": 1343,
    "text": "11:47. Phone par outgoing call tha... tareekh kal raat ki.",
    "emphasis": [
      "11:47.",
      "outgoing",
      "kal",
      "raat"
    ]
  },
  {
    "id": "s10_phone",
    "scene": 10,
    "speaker": "phone",
    "startSec": 45.45,
    "endSec": 46.948,
    "startFrame": 1364,
    "endFrame": 1408,
    "text": "\"Hello? Kaun?\"",
    "emphasis": [
      "\"Hello?",
      "Kaun?\""
    ]
  },
  {
    "id": "s10_narr",
    "scene": 10,
    "speaker": "narrator",
    "startSec": 47.15,
    "endSec": 49.826,
    "startFrame": 1414,
    "endFrame": 1495,
    "text": "Doosri taraf se uski apni awaaz aayi.",
    "emphasis": [
      "apni",
      "awaaz"
    ]
  },
  {
    "id": "s11_narr",
    "scene": 11,
    "speaker": "narrator",
    "startSec": 50.25,
    "endSec": 53.99,
    "startFrame": 1508,
    "endFrame": 1620,
    "text": "Aarav chillana chahta tha, par uske hoth khud bolne lage.",
    "emphasis": [
      "hoth",
      "khud",
      "bolne"
    ]
  },
  {
    "id": "s12",
    "scene": 12,
    "speaker": "aarav_possessed",
    "startSec": 55.2,
    "endSec": 59.01,
    "startFrame": 1656,
    "endFrame": 1770,
    "text": "Main kal ka Aarav hoon. Kal isi waqt light band mat karna.",
    "emphasis": [
      "kal",
      "light",
      "band",
      "mat",
      "karna."
    ]
  }
];
