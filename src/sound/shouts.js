// The enemy's shouts, by id. TO BE CHECKED BY A RUSSIAN SPEAKER before anything is recorded: only short, common words are used here, but
// nobody who speaks the language has read them. They are never shown on the screen.
// ru: what is said. say: roughly how it sounds. en: what it means. when: heard, seen, near, fire, down (see below). how: for the one who reads.
// A recording is called voice/<id>.mp3 and is packed into the page by build.mjs like the lines of the radio. Until then it is silent.
//   heard  he hears motors and sees nothing      seen  the first one sees it      near  it comes straight at him
//   fire   they begin to shoot                   down  it has been shot down
export const SHOUTS = {
  'ru.heard.1': { when: 'heard', ru: 'Тихо!', say: 'TEE-kha', en: 'Quiet!', how: 'sharp, half whispered' },
  'ru.heard.2': { when: 'heard', ru: 'Слышишь?', say: 'SLY-shish', en: 'Do you hear that?', how: 'low, worried' },
  'ru.seen.1': { when: 'seen', ru: 'Дрон!', say: 'dron', en: 'Drone!', how: 'shouted, as a warning to everybody' },
  'ru.seen.2': { when: 'seen', ru: 'Воздух!', say: 'VOZ-dukh', en: 'Air! (the usual warning of something in the sky)', how: 'shouted, long first vowel' },
  'ru.seen.3': { when: 'seen', ru: 'Вон он!', say: 'von on', en: 'There it is!', how: 'pointing' },
  'ru.near.1': { when: 'near', ru: 'Ложись!', say: 'la-ZHEES', en: 'Get down!', how: 'screamed' },
  'ru.near.2': { when: 'near', ru: 'Бегом!', say: 'bi-GOM', en: 'Run! (on the double)', how: 'screamed, out of breath' },
  'ru.near.3': { when: 'near', ru: 'В укрытие!', say: 'v oo-KRY-ti-ye', en: 'Take cover!', how: 'shouted to the others' },
  'ru.fire.1': { when: 'fire', ru: 'Огонь!', say: 'a-GON', en: 'Fire!', how: 'an order' },
  'ru.fire.2': { when: 'fire', ru: 'Стреляй!', say: 'stri-LYAI', en: 'Shoot!', how: 'to one man, frightened' },
  'ru.down.1': { when: 'down', ru: 'Есть!', say: 'yest', en: 'Got it!', how: 'relieved' },
  'ru.down.2': { when: 'down', ru: 'Попал!', say: 'pa-PAL', en: 'Hit!', how: 'relieved, almost laughing' },
};
