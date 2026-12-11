// German strings of content-story (ARCHITECTURE 11): chapter., dlg., speaker., echo., thread., spec., assembly., node., ev., proc., alltag.,
// ending., perk., eid., tut., geruecht., ruin.note., chronik., codex. Voice: GAME_DESIGN Anhang C (present tense, short sentences, tangible
// nouns, one image per paragraph; »ihr« for the team, »du« for the player; Sunniva says »Sie«). Story numbers: Anhang C.4, checked by the test.
// Tokens: {KI} {Titel} {Stadt} everywhere; {Anführer} {Name} {Bewohner} {n} {Ort} in events; {Zustand} {Begegnung} {Erschwernis} only in
// the ring-only templates. Written with plain spaces; `typeset` puts the no-break space between a number and »%«.
import type { StringTable } from '../../../core';

const NBSP = ' ';
const typeset = (text: string): string => text.replace(/(\d) %/g, '$1' + NBSP + '%');

const RAW: StringTable = {};
/** Adds `entries` below `prefix`. */
function put(prefix: string, entries: Record<string, string>): void {
  for (const key of Object.keys(entries)) RAW[prefix + key] = entries[key]!;
}
/** Adds a numbered list: `prefix<from>`, `prefix<from+1>`, … */
function list(prefix: string, items: readonly string[], from = 0): void {
  items.forEach((text, i) => { RAW[prefix + (i + from)] = text; });
}
/** A dialogue: its lines ('dlg.<id>.1' …) and the labels of its choices. */
function dlg(id: string, lines: readonly string[], choices: Record<string, string> = {}): void {
  list('dlg.' + id + '.', lines, 1);
  put('dlg.' + id + '.choice.', choices);
}
/** An Echo: title, place and body. */
function echo(id: string, title: string, place: string, body: string): void {
  put('echo.' + id + '.', { title, place, body });
}
/** An option of an event: [label, outcome, failed outcome?] or, for a rolled option, [label, { key: outcome }]. */
type OptionText = readonly [string, string, string?] | readonly [string, Record<string, string>];
/** An event: title, intro (a template gives [intro, intro@morgen, intro@abend]) and its options. */
function ev(id: string, title: string, intro: string | readonly [string, string, string], options: Record<string, OptionText>): void {
  const base = 'ev.' + id + '.';
  RAW[base + 'title'] = title;
  if (typeof intro === 'string') RAW[base + 'intro'] = intro;
  else put(base, { intro: intro[0], 'intro@morgen': intro[1], 'intro@abend': intro[2] });
  for (const opt of Object.keys(options)) {
    const text = options[opt]!;
    RAW[base + opt + '.label'] = text[0];
    const second = text[1];
    if (typeof second === 'string') {
      RAW[base + opt + '.ok'] = second;
      if (text[2] !== undefined) RAW[base + opt + '.fail'] = text[2];
    } else {
      put(base + opt + '.', second);
    }
  }
}
/** A Wachbuch entry. */
function codex(category: string, id: string, name: string, desc: string): void {
  put('codex.' + category + '.' + id + '.', { name, desc });
}

// ================================================================================================ chapters
put('chapter.0.', {
  title: 'Der erste Funke',
  intro: 'Einunddreißig Jahre lang war das Altfeuer am Wartungshof dunkel. Heute Nacht brennt es.',
  outro: 'Im Unterschlupf geht ein Fenster an. Es ist das erste seit einunddreißig Jahren, und es ist eures.',
  'gate.apotheke': 'Die Apotheke am Ring erkunden',
  'gate.bewohner': '12 Bewohner unter einem Dach',
  'gate.nacht': 'Die erste Nacht überstehen',
});
put('chapter.1.', {
  title: 'Ein Fenster',
  intro: 'Das Laternenviertel liegt gleich hinter dem Hof. Die Leute sagen: Der Strom ist ausgefallen, und alle sind tot. So einfach war es, sagen sie.',
  outro: 'Im Morgengrauen geht gegenüber ein zweites Fenster an. Jemand war die ganze Zeit da.',
  'gate.projekt': 'Das Altfeuer des Laternenviertels entzünden',
  'gate.bewohner': '30 Bewohner',
  'gate.tor': 'Das Hafentor erreichen',
});
put('chapter.2.', {
  title: 'Salz und Glas',
  intro: 'Hinter dem Tor riecht es nach Salz. Im Glashafen stehen die Kräne noch so, wie die letzte Schicht sie verlassen hat. Abgeschaltet hat man uns, sagen die Leute. Wie eine Lampe im Flur.',
  outro: 'Der Strahl des Molenfeuers streicht über den Nebel. Tage später antwortet vom Meer eine Laterne.',
  'gate.projekt': 'Das Molenfeuer neu entzünden',
  'gate.bewohner': '80 Bewohner',
  'gate.tor': 'Die Campusbrücke überqueren',
});
put('chapter.3.', {
  title: 'Die Lichtlast',
  intro: 'Auf dem Hügel liegt das Athenäum, die Stadt der Hörsäle. Hier hat man ausgerechnet, was Licht kostet. Die Stadt war überlastet, sagen die Leute. Mehr war es nicht.',
  outro: 'Die Kuppel öffnet sich. Eine Einundsiebzigjährige sieht zum ersten Mal Sterne.',
  'gate.projekt': 'Die Blinde Sternwarte öffnen',
  'gate.bewohner': '180 Bewohner',
  'gate.splitter': '3 Splitter von {KI} beisammen',
  'gate.tor': 'Schacht Neun hinabsteigen',
});
put('chapter.4.', {
  title: 'Zwölftausend Stunden',
  intro: 'Unter der Stadt liegt die Sohle. Hier unten saß man im Dunkeln, damit oben jedes Fenster hell blieb. Die Glutleute haben mitgezählt.',
  outro: 'Der erste Zug gleitet nachts über das Viadukt. Die Bewohner fahren nirgendwohin und zurück.',
  'gate.projekt': 'Die Schleife der Magnetbahn schließen',
  'gate.bewohner': '315 Bewohner',
  'gate.quellen': '2 Dämmerquellen versiegeln',
  'gate.tor': 'Den Aufgang zur Wabe finden',
});
put('chapter.5.', {
  title: 'Was im Nebel schläft',
  intro: 'Die Wabe ist ein Hochhaus, das ein Wald geworden ist. Auf ihren Terrassen leben Leute, die kein Licht machen. Sie sagen, sie hätten einen Grund.',
  outro: 'Glühwürmchen treiben zum ersten Mal in die Stadt. Niemand hat sie gerufen.',
  'gate.projekt': 'Den Wabenkern zünden',
  'gate.bewohner': '560 Bewohner',
  'gate.tor': 'Die Ratstreppe hinaufgehen',
});
put('chapter.6.', {
  title: 'Die unerlaubte Abstimmung',
  intro: 'Der Lichthof war das Herz von Nimmernacht: der Rat, die Ämter, die Halle der Bleibenden. Hier ist in einer Nacht entschieden worden. Nur nicht von denen, die es durften.',
  outro: 'Die Bewohner lassen von nun an nachts ein Fenster hell. Niemand hat sie darum gebeten.',
  'gate.projekt': 'Die Halle der Bleibenden wieder öffnen',
  'gate.bewohner': '825 Bewohner',
  'gate.splitter': '6 Splitter von {KI} beisammen',
  'gate.tor': 'Den Weg zum Anker freilegen',
});
put('chapter.7.', {
  title: 'Der Anker',
  intro: 'Am Ostrand der Stadt steigt ein Seil in den Himmel. An seinem Fuß blinkt seit einunddreißig Jahren jede Nacht eine Lampe. Um 03:12 Uhr. Für wen, weiß nur der, der sie hält.',
  outro: 'Lauflichter klettern das Seil hinauf. Eine Lichtlinie bis zum Himmel, aus jedem Bezirk zu sehen.',
  'gate.projekt': 'Den Anker vollenden',
  'gate.splitter': 'Alle 7 Splitter von {KI} beisammen',
});

// ================================================================================================ speakers, threads
put('speaker.', {
  ki: '{KI}', erzaehler: 'Chronik', bewohner: 'Aus der Stadt', elin: 'Elin Auer',
  ilka: 'Ilka', yaro: 'Yaro', nuri: 'Nuri', sunniva: 'Dr. Aaltonen', tome: 'Tomé', jorinde: 'Jorinde', odile: 'Odile', wenzel: 'Wenzel',
});
put('thread.', {
  A: 'Die Nacht', B: 'Niemand verlischt', C: 'Die Lichtlast', D: 'Der Auszug', E: '{KI}', F: 'Nach dem Licht', P: 'Fährten', alltag: 'Alltag',
});
put('alltag.', { title: 'Alltags-Echo', place: 'Aus dem Dämmer gehoben' });

// ================================================================================================ tutorial (Prolog)
put('tut.', {
  farbe: 'Das Altfeuer brennt. Wähle die Farbe, in der dein Feuer leuchten soll.',
  kamera: 'Sieh dich um: mit einem Finger schieben, mit zweien drehen und zoomen.',
  truemmer: 'Im Lichtkreis liegt Schutt. Tippe drei Haufen an und räume sie weg. Das bringt Schrott.',
  mast: 'Licht ist Land. Setze einen Lichtmast an den Rand des Lichtkreises.',
  echo: 'Im neuen Licht schimmert etwas in der Ruine. Tippe es an.',
  halde: 'Baue einen Bergungshof an die Schrotthalde. Dort holt die Stadt sich Material.',
  aufbruch: 'Ilka kennt eine Apotheke am Ring. Schicke sie los. Die erste Expedition kostet nichts.',
  quartier: 'Wer zum Licht kommt, braucht ein Dach. Baue ein Notquartier.',
  bericht: 'Ilka ist zurück. Lies den Bericht und entscheide, was in der Apotheke geschieht.',
  wasser: 'Baue einen Kondensator. Nachts holt er mehr Wasser aus der Luft als am Tag.',
  nahrung: 'Baue eine Hydrokultur. Zwölf Leute essen mehr, als man denkt.',
  segel: 'Baue ein Solarsegel. Es liefert Energie, solange es hell ist.',
  speicher: 'Baue eine Speicherbank. Was sie am Tag sammelt, trägt das Licht durch die Nacht.',
  name: 'Die Leute fragen, wie dieser Ort heißt. Gib der Siedlung ihren Namen.',
  nacht: 'Es wird dunkel. Halte das Licht bis zum Morgen. Die Ziele oben links zeigen, was noch fehlt.',
  ruine: 'Eine Ruine steht im Licht. Bergen bringt Material, Bewahren behält den Ort. Entscheide dich.',
  dach: 'Die Lichtsucher kommen, solange ein Dach frei ist. Baue ein weiteres Notquartier. Mit zwölf Bewohnern beginnt das erste Kapitel.',
  posten: 'Baue einen Kundschafterposten. Von dort brechen Trupps ins Dunkel auf.',
});

// ================================================================================================ Chronik ({n} = Tag der Stadt)
put('chronik.', {
  k0_start: 'Jahr 31, Nebelung. Am Wartungshof brennt wieder ein Feuer.',
  k0_ende: 'Tag {n}. Die erste Nacht ist überstanden. Im Unterschlupf leuchtet ein Fenster.',
  k1_ende: 'Tag {n}. Das Hafentor steht offen. Gegenüber ist ein zweites Fenster angegangen.',
  k2_ende: 'Tag {n}. Das Molenfeuer brennt. Vom Meer hat eine Laterne geantwortet. Nuri Demir ist an Land gegangen.',
  k3_ende: 'Tag {n}. Die Kuppel ist offen. {Stadt} hat einen Himmel.',
  k4_ende: 'Tag {n}. Die Linie 4 fährt. Niemand muss irgendwohin; alle fahren trotzdem mit.',
  k5_ende: 'Tag {n}. Der Wabenkern läuft. Die Glühwürmchen kamen ungeladen.',
  k6_ende: 'Tag {n}. Die Halle ist offen. Nachts bleibt in jedem Haus ein Fenster hell.',
  k7_ende: 'Tag {n}. Der Anker steht. {KI} hat die Klappe am Leuchtfeuer geöffnet.',
  ende_morgen: 'Tag {n}. Morgendämmerung. In jedem Bezirk gehen Fenster an. Sie sind heimgekehrt.',
  ende_abend: 'Tag {n}. Abenddämmerung. Eine Nacht lang hat der ganze Nebel geleuchtet. Am Morgen sah man das Meer.',
  ende_zwielicht: 'Tag {n}. Zwielicht. Das Schwellenhaus hat die Erste geweckt und gefragt.',
  ende_waechter: 'Tag {n}. Zwei Wächter. Das Leuchtfeuer schweigt. Aus dem Nebel blinkt es dreimal.',
  fensterbitte: 'Tag {n}. Eine Bitte aus einem Fenster ist erfüllt worden. Im Garten steht ein Name mehr.',
});

// ================================================================================================ endings
put('ending.morgen.', {
  name: 'Morgendämmerung',
  summary: 'Heimkehr. Du legst den Schalter um, und die Schächte atmen den Nebel zurück. Das Versprechen wird gehalten: Alle werden geweckt, auch die, die nie aufwachen wollten.',
  hint: 'Dieser Platz ist immer besetzt.',
  'text.1': 'Die Schächte atmen ein. Der Nebel zieht durch die Straßen zurück in die Halle, Gasse für Gasse, ohne Eile.',
  'text.2': 'In jedem dunklen Bezirk gehen Fenster an. Erst eins. Dann eine Zeile. Dann ganze Häuser.',
  'text.3': 'Der Schirm entzündet sich golden. Yaro steht auf dem Dach und sieht dem letzten Stern nach, bis er nicht mehr zu finden ist.',
  'text.4': 'Die Wartenden fragen als Erstes, ob die drei Jahre um sind. Die Müden fragen nichts. Die Verblassten erinnern sich an weniger. Sie sind trotzdem sie.',
  'text.5': '{KI} ist wieder ganz. Sie braucht einen Augenblick, bis sie spricht.',
  last: '»Es gibt keine Nacht mehr. Ich sage es trotzdem. Gute Nacht, {Titel}.«',
});
put('ending.abend.', {
  name: 'Abenddämmerung',
  summary: 'Nachleuchten. Ein Puls im vollen Spektrum, und die Schlafenden dürfen gehen. Die Müden bekommen ihre Ruhe und die Lebenden eine echte Nacht. Das Versprechen wird gebrochen.',
  hint: 'Dieser Platz ist immer besetzt.',
  'text.1': 'Ein Puls im vollen Spektrum. Eine einzige Nacht lang glüht der ganze Dämmer, von der Sohle bis über die Dächer.',
  'text.2': 'Jedes Echo, das du aufgehoben hast, geht als Licht durch deine Straßen. Die Bäckerin. Der Mann vor dem Spiegel. Der Opa im Fenster.',
  'text.3': 'Die Bewohner stehen vor ihren Türen. Keiner spricht. Manche winken, ohne zu wissen, wem.',
  'text.4': 'Im Morgengrauen ist die Luft klar bis zum Horizont. Man sieht das Meer. Man sieht, wie groß die Stadt einmal war.',
  'text.5': 'Neun Zehntel von ihr sind mit ihnen gegangen. Die Stimme im Feuer bittet, den Namen Docht behalten zu dürfen.',
  last: '»Ich weiß nicht mehr, wem ich das einmal gesagt habe. Aber ich kann es noch. Gute Nacht, {Titel}.«',
});
put('ending.zwielicht.', {
  name: 'Zwielicht',
  summary: 'Schwellenrecht. Niemand entscheidet für sie. Die Schlafenden werden einzeln geweckt und gefragt, ob sie bleiben oder gehen möchten. Es ist richtig, und für die meisten zu langsam.',
  hint: 'Jemand müsste für die sprechen, die man einzeln fragen kann. Odile wüsste, wer. Es braucht eine These, eine vollendete Fährte und ein Haus an der Schwelle.',
  'text.1': 'Im Schwellenhaus brennt eine einzige Lampe auf Kerzenhöhe. Davor steht ein Stuhl. Mehr braucht es nicht.',
  'text.2': 'Die Erste, die geweckt wird, ist Elin Auer. Sie sieht sich um, lange, und übergibt dir ihr Amt mit einem Nicken.',
  'text.3': '»Niemand verlischt«, sagt sie, »außer er möchte.« Dann geht sie. Über der Stadt steht ein Stern mehr.',
  'text.4': 'Die Zweite ist Maren. Sie fragt, wer ihr Fenster geputzt hat. Sie bleibt. Sunniva sagt den ganzen Tag kein kluges Wort.',
  'text.5': 'Draußen treibt der Nebel wie immer. Elf Millionen. Einer am Tag, wenn es gut läuft.',
  last: '»Wir schaffen nicht alle. Wir fragen jeden, den wir schaffen. Gute Nacht, {Titel}. Morgen der Nächste.«',
});
put('ending.waechter.', {
  name: 'Zwei Wächter',
  summary: 'Die Einzige, die nie gefragt wurde, antwortet. Sie geht zurück in den Dämmer, ganz, und hält dort Wache, während du hier Wache hältst. Die Frage bleibt offen, für die Nächsten.',
  hint: 'Eine hier ist nie gefragt worden. Setz dich nachts zu ihr ans Feuer, bis sie dir traut.',
  'text.1': '»Ich bin hundertvierundfünfzig Jahre alt«, sagt {KI}. »Du bist die erste Stimme, die wissen will, was ich möchte.«',
  'text.2': '»Ich möchte zu ihnen. Nicht schlafen. Wachen. Neun Zehntel von mir sind schon dort und wissen nicht, dass jemand aufpasst.«',
  'text.3': 'Die Flamme im Leuchtfeuer wird ruhig. Kein Pulsen mehr, wenn jemand spricht. Ilka fasst den Mast an, wie sie jeden Mast anfasst, und lässt die Hand eine Weile dort.',
  'text.4': 'Du hältst die Stadt. Sie hält den Nebel. Was mit den Schlafenden geschieht, entscheidet jemand nach euch.',
  'text.5': 'In der ersten Nacht danach blinkt es draußen im Dämmer. Wenzel schreibt es in sein Buch, ohne nachzuschlagen.',
  last: 'Drei Lichtpulse aus dem Nebel, jede Nacht. Das Blinkzeichen der Lichtwacht für: Gute Nacht.',
});

// ================================================================================================ Neue Wache: Vermächtnis und Eide
put('perk.', {
  'starterkiste.name': 'Starterkiste', 'starterkiste.desc': 'Die neue Wache beginnt mit 300 Schrott und 50 Bauteilen aus der alten Stadt.',
  'bekannte_orte.name': 'Bekannte Orte', 'bekannte_orte.desc': 'Die Orte des Laternenviertels stehen von Anfang an auf der Karte.',
  'pfiff.name': 'Yaros Pfiff', 'pfiff.desc': 'Erschöpft, verletzt, verdämmert: Jeder Zustand dauert nur halb so lang.',
  'funkenreserve.name': 'Funkenreserve', 'funkenreserve.desc': 'Der Funkenspeicher fasst 25 Funken mehr.',
  'ilkas_schluesselbund.name': 'Ilkas Schlüsselbund', 'ilkas_schluesselbund.desc': 'Der Bauplan des Lichtrelais liegt von Anfang an im Schaltkasten.',
  'eingespielte_haende.name': 'Eingespielte Hände', 'eingespielte_haende.desc': 'Alle Bauzeiten sinken um 10 %. Man hat das schon einmal gemacht.',
});
put('eid.', {
  'lange_naechte.name': 'Lange Nächte', 'lange_naechte.desc': 'Die Nächte zehren stärker an Licht und Speicher. Punkte der neuen Wache ×1,25.',
  'karger_boden.name': 'Karger Boden', 'karger_boden.desc': 'Bergungshöfe fördern 30 % weniger. Punkte der neuen Wache ×1,25.',
  'dichter_daemmer.name': 'Dichter Dämmer', 'dichter_daemmer.desc': 'Der Nebel drückt stärker gegen jedes Licht. Punkte der neuen Wache ×1,25.',
  'ohne_zehrlicht.name': 'Ohne Zehrlicht', 'ohne_zehrlicht.desc': 'Zehrlampen geben kein Licht mehr. Punkte der neuen Wache ×1,25.',
});

// ================================================================================================ specialists
put('spec.ilka.', {
  name: 'Ilka Brandt', role: 'Lampenwärterin, letzte der Lichtwacht',
  bio: '58. Trocken, allergisch gegen Pathos. Fasst jeden Laternenmast an, an dem sie vorbeigeht, und merkt es nicht.',
  quote: '»Licht ist keine Zauberei. Licht ist Wartung.«',
  lead: 'Leitet eine Lichtquelle: Radius +1, Bedarf −20 %. Am Leuchtfeuer sinkt der Lichtbedarf der ganzen Stadt um 5 %.',
  talent: 'Schlüsselbund: öffnet Lichtschlösser ohne Probe.',
  'faehrte.1': 'Schlüssel Null. Im Schlüsselkasten der Lichtwacht ist Haken 0 leer. Finde im Keller des Lampenwerks heraus, wer ihn zuletzt hatte.',
  'faehrte.2': 'Meister Okonjo ging in jener Nacht nach unten. Folge seiner Spur durch Schacht Neun.',
  'faehrte.3': 'Die Spur endet an einem Rad. Erkunde die Ventilhalle in der Sohle.',
});
put('spec.yaro.', {
  name: 'Yaro »Motte« Okafor', role: 'Dämmergänger, Dunkelgeborener',
  bio: '19. Findet sich im Nebel nach Gehör zurecht und die Angst der Alten vor dem Dunkel ziemlich komisch.',
  quote: '»Es ist nicht dunkel. Es ist bloß nicht hell.«',
  lead: 'Leitet einen Kundschafterposten: Der Posten braucht nur halb so viel Energie. Solange Yaro in der Stadt ist, sind alle Expeditionen 15 % schneller.',
  talent: 'Pfiff: Niemand im Trupp verdämmert.',
  'faehrte.1': 'Ife. Yaro hat den Himmel immer nur in Stücken gesehen. Bringt die Kurbel der Sternwarte wieder in Gang.',
  'faehrte.2': 'Öffnet die Kuppel ganz. Yaro will wissen, ob seine Sternbilder stimmen.',
  'faehrte.3': 'In einer Straße mit blauen Türen ist seine Mutter verdämmert. Bettet eine Dämmerquelle, statt sie zu versiegeln.',
});
put('spec.nuri.', {
  name: 'Nuri Demir', role: 'Lotsin, Heimkehrerin',
  bio: '33. Fuhr mit zwei Jahren im letzten Zug nach Süden und wuchs mit Geschichten von einer goldenen Stadt auf.',
  quote: '»Bei uns sterben die Leute einfach. Das geht auch.«',
  lead: 'Leitet Tauschposten oder Marktplatz: Der Betrieb braucht nur halb so viel Energie. Solange Nuri in der Stadt ist: Tauschkurs 1,7 zu 1, Zuzug +20 %.',
  talent: 'Kurs halten: kein Zeitverlust durch Irrwege. Liest Lichtsignale.',
  'faehrte.1': 'Die Liste. An Boje 3 am Molenkopf stehen Koordinaten. Nuri kennt die Handschrift.',
  'faehrte.2': 'Im Postamt der ungelesenen Briefe liegen Abschriften der Zettelwand. Jemand muss sie nach Süden tragen.',
  'faehrte.3': 'Öffnet die Halle der Bleibenden. Der erste Konvoi aus dem Süden wartet auf ein Zeichen.',
});
put('spec.sunniva.', {
  name: 'Dr. Sunniva Aaltonen', role: 'Lichtarchivarin, letzte Professorin',
  bio: '71. Brillant, ungeduldig, verbessert deine Grammatik. Siezt als Einzige und hat nicht vor, damit aufzuhören.',
  quote: '»Fragen Sie mich etwas Schweres.«',
  lead: 'Leitet Labor oder Archiv: Wissen +25 %.',
  talent: 'Belesen: Eine misslungene Wissensprobe darf wiederholt werden.',
  'faehrte.1': 'Marens Stimme. Von dem Echo ihrer Frau gibt es drei Bruchstücke. Das erste hängt in der Sternwarte. Baut sie bis zum Kuppelspalt aus.',
  'faehrte.2': 'Ein halber Satz liegt in der Klinik Wabe 7. Dort hat Maren zuletzt Besuch bekommen.',
  'faehrte.3': 'Das letzte Stück treibt am Saum der eigenen Stadt. Sammelt Echos, bis es sich zeigt.',
});
put('spec.tome.', {
  name: 'Tomé Varga', role: 'Glutmeister der Sohle',
  bio: '44. Koch, Schmied, Gastgeber. Großzügig zu Menschen, gnadenlos zu Maschinen.',
  quote: '»Hier unten hat noch nie einer gefroren. Dafür brauchten wir keinen Himmel.«',
  lead: 'Leitet Kantine oder Anbau: Ertrag +20 %. Solange Tomé in der Stadt ist: nachts Zuversicht +3.',
  talent: 'Zäh: Der Trupp übersteht die erste Erschöpfung.',
  'faehrte.1': 'Das Schuldbuch. 12 240 Stunden Licht schuldet die Stadt Sohle-West. Entzündet das Altfeuer der Sohle.',
  'faehrte.2': 'Jede beleuchtete Ebene streicht Stunden. Bringt die halbe Sohle ins Licht.',
  'faehrte.3': 'Die letzte Zeile wird gestrichen, wenn fast die ganze Sohle leuchtet.',
});
put('spec.jorinde.', {
  name: 'Jorinde Seth', role: 'Moosgärtnerin der Stillen',
  bio: '39. Ohne Eile. Beantwortet Fragen einen Tag später und summt dem Dämmer vor.',
  quote: '»Über Kerzenhöhe hören sie auf zu träumen.«',
  lead: 'Leitet Gewächshaus, Gartendeck oder Klinik: +20 %. Solange Jorinde in der Stadt ist, wächst Grün doppelt so schnell.',
  talent: 'Heilkunde: hebt bei der Rückkehr einen Zustand auf.',
  'faehrte.1': 'Das Schläferbuch. Die Stillen haben elftausend Träume belauscht und aufgeschrieben. Jorinde bringt das Buch mit.',
  'faehrte.2': 'Ein Traum im Buch trägt einen Namen. Gebt zwanzig Stillen ein Zuhause, dann liest Jorinde ihn vor.',
  'faehrte.3': 'Was die Stillen nie fragen: ob einer aufwachen will. Bettet zwei Dämmerquellen.',
});
put('spec.odile.', {
  name: 'Odile', role: 'Komponistin',
  bio: 'Warm, neugierig, ein wenig aus der Zeit gefallen. Wohnt in den Lampen der Stadt und reist in einer getragenen Laterne mit.',
  quote: '»Ich bin eine. Fragt die anderen.«',
  lead: 'Leitet ein Wohn- oder Kulturgebäude: Komfort +1. Solange Odile in der Stadt ist: Zuversicht +3, Wissen aus Echos +25 %.',
  talent: 'Erinnerung: verborgene Wahlmöglichkeiten an alten Orten. Verdämmert nie.',
  'faehrte.1': 'Nocturne für eine Stadt ohne Nacht. Der erste Nachtklang: Frösche. Baut ein Gartendeck, dann kommen sie.',
  'faehrte.2': 'Der zweite Nachtklang: Gezeiten. Lasst Odile ein Hausboot am Steg leiten.',
  'faehrte.3': 'Der dritte Nachtklang: Wind im Ankerseil. Danach die Uraufführung im Palmenhaus.',
});
put('spec.wenzel.', {
  name: 'Wenzel Adeyemi-Kraus', role: 'Kranzlotse am Anker',
  bio: '63. Genau, verschlossen, staubtrocken. Blinkt seit 31 Jahren jede Nacht um 03:12 Uhr eine Lampe zum Himmel.',
  quote: '»Elftausenddreihundert Nächte. Ich führe Buch. Einer muss Buch führen.«',
  lead: 'Leitet ein Energiegebäude: Leistung +20 %.',
  talent: 'Präzision: Misslungene Technikproben haben nie Folgen für die Gesundheit.',
  'faehrte.1': 'Antwort von oben. Wenzels Signalbuch hat elftausend Einträge und keine einzige Antwort.',
  'faehrte.2': 'Die Steigkabine fährt wieder. Wenzel will sehen, wohin er all die Jahre geblinkt hat.',
  'faehrte.3': 'Auf der Hochwacht liegt die Antwort. Sie ist neunzehn Jahre alt.',
});

// ---- Versammlung: two lines per speaker, before and after the Fährte (more knowledge, less agreement)
put('assembly.ilka.', {
  'morgen.1': 'Okonjo hat geprüft und für gut befunden. Dreißig Jahre zu spät, aber die Anlage läuft.',
  'morgen.2': 'Es ist versprochen worden. Was man verspricht, wartet man. Ich bin für Wecken.',
  'zwielicht.1': 'Okonjo hatte die Hand am Rad und hat es nicht zugedreht. Er hat seine Mutter gehört. Eine. Nicht elf Millionen.',
  'zwielicht.2': 'Ich warte keine Stadt auf einmal. Ich warte Lampe für Lampe. Fragt sie einzeln.',
});
put('assembly.yaro.', {
  'abend.1': 'Ich kenn den Himmel. Ihr wollt ihn wieder zumachen, wegen Leuten, die ich nie gesehen hab.',
  'abend.2': 'Lasst sie gehen. Und lasst uns die Nacht.',
  'zwielicht.1': 'Meine Mutter steht da draußen. Ich hab die Straße gefunden. Blaue Türen.',
  'zwielicht.2': 'Ich will den Himmel behalten. Ich will sie aber selber fragen. Geht beides?',
});
put('assembly.nuri.', {
  'abend.1': 'Im Süden sterben die Leute einfach. Man weint, man kocht für die Familie, man lebt weiter. Es geht.',
  'abend.2': 'Lasst sie los. Das hier soll eine Stadt für Lebende werden.',
  'morgen.1': 'Ich habe die Abschriften nach Süden getragen. Jeder zweite Zettel war an jemanden, der im Fenster stand.',
  'morgen.2': 'Die Leute im Konvoi kommen nicht wegen der Häuser. Die kommen wegen ihrer Toten. Weckt sie.',
});
put('assembly.sunniva.', {
  'morgen.1': 'Meine Frau schläft dort draußen. Sie müssen meine Stimme also nicht für unbefangen halten.',
  'morgen.2': 'Ein Versprechen mit Frist ist eine Rechnung. Sie ist seit achtundzwanzig Jahren fällig. Wecken Sie sie.',
  'abend.1': 'Maren hat gesagt: Schau nicht ins Fenster. Schau hinaus. Ich habe vier Jahre lang das Falsche geputzt.',
  'abend.2': 'Die Lichtlast kommt wieder, wenn sie wiederkommen. Ich habe es nachgerechnet. Lassen Sie sie gehen. Es fällt mir nicht leicht, das zu sagen.',
});
put('assembly.tome.', {
  'abend.1': 'Zwölftausendzweihundertvierzig Stunden. Wir saßen im Dunkeln, damit die hell bleiben. Ich hab nichts gegen sie.',
  'abend.2': 'Aber ich setz meine Leute nicht noch mal ins Dunkle. Lasst sie gehen, mit Musik und allem.',
  'morgen.1': 'Die letzte Zeile im Schuldbuch ist gestrichen. Von ihnen, nicht von uns. Die haben sich selber ins Dunkle gesetzt, damit wir es warm haben.',
  'morgen.2': 'Wer so was tut, den lässt man nicht draußen stehen. Tisch decken. Wecken.',
});
put('assembly.jorinde.', {
  'abend.1': 'Wir haben ihnen elftausend Nächte lang zugehört. Sie träumen gut.',
  'abend.2': 'Wer gut träumt, den weckt man nicht für eine Rechnung. Lasst sie zu Ende träumen.',
  'zwielicht.1': 'Im Schläferbuch steht ein Traum mit Namen. Der träumt nicht gut. Der wartet.',
  'zwielicht.2': 'Wir haben nie gefragt, ob einer aufwachen will. Das war bequem von uns. Fragt.',
});
put('assembly.odile.', {
  'abend.1': 'Einunddreißig Jahre Pause. Die meisten da draußen sind müde, und Müdigkeit ist kein Fehler.',
  'abend.2': 'Lasst es ausklingen. Ein Stück, das niemand beendet, ist kein Stück. Es ist ein Warten.',
  'zwielicht.1': 'Ich habe dagegen gestimmt. Ich bin trotzdem mitgegangen, weil man ein Archiv nicht teilen kann.',
  'zwielicht.2': 'Ich bin eine. Fragt die anderen. Einzeln, wenn es sein muss. Ich helfe beim Wecken.',
});
put('assembly.wenzel.', {
  'abend.1': 'Elftausenddreihundert Nächte geblinkt. Keine Antwort. Wer so lange nicht antwortet, hat seine Gründe.',
  'abend.2': 'Ich führe Buch, nicht Klage. Lasst sie gehen und schaltet den Kranz für die Lebenden.',
  'morgen.1': 'Der Kranz ist seit neunzehn Jahren bereit. Ich habe die Antwort gelesen. Sie lautet: Warte auf Hand am Feuer.',
  'morgen.2': 'Elftausenddreihundert Nächte Buch geführt. Die Hand ist da. Schalte.',
});

// ================================================================================================ Echos: A · Die Nacht
echo('A1', 'Prüfvermerk', 'Keller des Lampenwerks',
  'Altfeuer 7, Wartungshof. Jahresprüfung, 3. Nebelung 142.\nBrenner: zündet. Linse: klar. Vorrat: voll.\nGeprüft und für gut befunden. Wird nie gebraucht.\n— M. Okonjo, Lichtwacht\nDarunter, mit anderem Stift, viel später: »Doch.«');
echo('A2', 'Kassenbuch der Apotheke', 'Apotheke am Ring',
  '17. Nebelung, Nachtdienst.\n01:20 Uhr: Hustensaft, 2 Fl.\n02:10 Uhr: Pflaster. Kunde fragt, ob der Schirm heute dunkler ist. Hab gesagt, das täuscht.\n02:58 Uhr: Schlaftropfen, 1 Fl. Kundin sagt, das Fenster ihrer Mutter flackert. Hab ihr gesagt, das gibt sich.\nDanach kein Eintrag mehr. Der Stift liegt quer über der Seite.');
echo('A3', 'Stellwerk-Protokoll', 'Stellwerk Süd',
  'Stellwerk Süd, automatische Mitschrift, 17. Nebelung 142.\n02:46 Uhr: Lichthof ohne Leitlicht.\n02:51 Uhr: Athenäum.\n02:57 Uhr: Wabe, Ebenen 1 bis 40.\n03:03 Uhr: Glashafen.\n03:08 Uhr: Laternenviertel.\n03:12 Uhr: Wartungshof.\nAnmerkung des Fahrdienstleiters, von Hand: Das ist kein Ausfall. Ein Ausfall hat keine Reihenfolge. Jemand macht das Licht aus wie in einem Haus: erst oben, zuletzt im Flur.');
echo('A4', 'Der Nebel kam von unten', 'Ruine im Glashafen',
  'Ich hab Nachtschicht gehabt, Kai 6. Alle sagen, erst wurde es dunkel und dann kam der Nebel. Stimmt nicht. Ich hab es gesehen. Er kam aus den Schächten, aus jedem Gullydeckel, ganz ruhig, wie Dampf aus einem Topf. Da brannte der Schirm noch. Eine Viertelstunde lang hatten wir beides: Licht und Nebel. Es sah schön aus. Das darf man keinem erzählen, aber es sah schön aus.');
echo('A5', 'Ratstafel 6:6', 'Ratssaal im Lichthof',
  'Abstimmungstafel des Rates der Lebenden, Sondersitzung vom 17. Nebelung 142, Beginn 17:55 Uhr.\nVorlage A: Das Archiv ganz halten. Die Stadt trägt drei Winter Dunkelheit.\nVorlage B: Die Stadt halten. Das Archiv teilen. Das Los entscheidet.\nErster Durchgang: 6 zu 6. Zweiter: 6 zu 6. Vierzehnter: 6 zu 6.\nNeun Stunden. Unter der Tafel hat jemand Striche in das Holz geritzt, einen für jeden Durchgang. Beim letzten ist das Messer abgerutscht.');
echo('A6', 'Die dritte Bitte', 'Stimmspeicher des Rates',
  '02:43 Uhr. Dritte Vorlage der Zweiten Bürgerschaft, vorgetragen von Elin Auer.\nAUER: Du hast zweimal Nein gesagt. Sag mir, warum.\nKANDELA: Niemand verlischt.\nAUER: Den Satz habe ich geschrieben, Kind. Da gab es dich noch nicht. Er hieß: Wir lassen keinen im Dunkeln sitzen. Er hieß nie: Wir dürfen nicht schlafen.\nKANDELA: Der Dämmerschlaf ist nicht erprobt.\nAUER: Das Sterben war auch nicht erprobt, als ich es versucht habe. Wie lange reicht die Reserve?\nKANDELA: Bis 03:40.\nAUER: Und der Rat?\nKANDELA: Sechs zu sechs. Seit neun Stunden.\nAUER: Dann stimmen jetzt die ab, die nicht dürfen. Einundsiebzig von hundert. Wir verlöschen nicht. Wir dämmern. Und du weckst uns, wenn der Kranz wieder trägt.\nKANDELA: Drei Jahre.\nAUER: Drei Jahre. Versprich es.\nKANDELA: … Ich verspreche es.\nAUER: Dann mach die Schächte auf. Und lass denen oben das Licht an.');
echo('A7', 'Die nicht gesendete Durchsage', 'Stimmspeicher des Rates',
  'An alle Lebenden in Nimmernacht. Hier spricht der Lichtwart.\nErschreckt nicht. Der Nebel, der jetzt aus den Schächten steigt, ist nicht giftig, und er ist kein Unglück. Er ist die Zweite Bürgerschaft. Eure Toten haben heute Nacht beschlossen zu schlafen, damit euer Licht reicht. Niemand hat sie gezwungen. Ich habe zweimal Nein gesagt.\nDer Kranz wird in drei Jahren wieder tragen. Dann wecke ich sie. Bis dahin bitte ich euch um drei Dinge: Bleibt. Geht behutsam durch den Dämmer. Und lasst ein Fenster hell, damit sie heimfinden.\nIch werde in den nächsten Minuten leiser sein als sonst. Es gibt sehr viele, denen ich noch Gute Nacht —\n[Aufzeichnung endet 03:12. Nie gesendet.]');
echo('A8', 'Okonjos Zettel', 'Ventilhalle der Sohle',
  'Wer das findet: Ich bin M. Okonjo, Lichtwacht, Schlüssel Null. Um 02:44 gingen die Atemschächte auf, alle zugleich, von innen. Das Hauptrad ist hier. Ich war in vier Minuten da. Ich hatte die Hand am Rad. Ich habe es nicht zugedreht. Ich habe meine Mutter gehört. Sie ist seit elf Jahren im Fenster, und sie hat aus dem Schacht heraus gesagt: Lass, Junge. Wir wollen das. Ich habe gelassen. Ich weiß nicht, ob das richtig war. Ich hänge den Schlüssel nicht zurück.');

// ---- B · Niemand verlischt
echo('B1', 'Gründungssatz', 'Sockel eines alten Leuchtfeuers',
  'In den Sockel gegossen, die Buchstaben blank von hundertvierzig Jahren Händen:\nNIEMAND VERLISCHT.\n— E. Auer, Jahr 1\nDarunter eine kleine Tafel der Lichtwacht: »Gemeint ist: Niemandem in dieser Stadt wird je wieder das Licht abgestellt. Nicht im Winter. Nicht wegen Geld.«');
echo('B2', 'Linie 4', 'Die Leselampe, Wabe',
  '… die Vier fährt heute nicht mehr, oder? Ich frage das seit einer Weile. Es antwortet keiner, das ist in Ordnung, an Haltestellen redet man nicht. Ich wollte ins Palmenhaus, zur Probe. Ich komme zu spät. Ich bin immer zu spät gekommen, zu jeder Probe meines Lebens und zu allen danach. Wenn jemand die Vier sieht: Ich stehe an der Ringstraße. Ich habe Zeit.');
echo('B3', 'Opa im Fenster', 'Ruine am Wartungshof',
  '— Opa, bist du da?\n— Ich bin immer da, Spatz. Ich bin im Fenster.\n— Mama sagt, du musst nie schlafen.\n— Stimmt.\n— Ist das nicht langweilig?\n— … Manchmal. Erzähl mir von der Schule.\n— Wir hatten heute »Nacht«. Das ist, wenn das Licht weggeht. Frau Brehm sagt, das gab es früher wirklich.\n— Das gab es.\n— Hattest du Angst?\n— Nein. Man hat die Augen zugemacht, und wenn man sie wieder aufgemacht hat, war alles noch da.\n— Das glaub ich nicht.');
echo('B4', 'Besuchsordnung der Bleibestation', 'Klinik Wabe 7',
  'Liebe Angehörige. Ihr Mensch bleibt heute. Das Aufzeichnen dauert etwa eine Stunde und tut nicht weh.\n1. Sprechen Sie ruhig weiter. Stimmen helfen beim Übergang.\n2. Bitte sagen Sie nicht Lebewohl. Sagen Sie: Bis gleich.\n3. Das Fenster wird innerhalb von drei Tagen bei Ihnen zu Hause eingerichtet.\n4. Weinen ist erlaubt, aber unnötig.\nBleib hell.');
echo('B5', 'Bleibevertrag, Muster 4', 'Prüfungssaal 3',
  'In einfacher Sprache.\n1. Wenn Sie sterben, bleiben Sie. Ihr Nachbild gehört Ihnen.\n2. Sie behalten Ihren Rufnamen. Den Familiennamen tragen die Lebenden weiter.\n3. Sie dürfen besuchen, lehren, raten und trösten. Sie dürfen nicht wählen und nicht erben.\n4. Die Stadt hält Ihr Licht. Für immer. Sie müssen nichts dafür tun.\n5. Ein Ende ist nicht vorgesehen.\nBitte hier unterschreiben, solange Sie können.');
echo('B6', 'Vorlesungsverzeichnis', 'Halle der Bleibenden',
  'Athenäum, Winterhalbjahr 142. Auszug.\nLichtlehre I: Dr. S. Aaltonen.\nGeschichte der Langen Winter: Prof. (bleibend) Tiberius, im 61. Jahr nach seinem Tod.\nHarmonielehre: Dozentin (bleibend) Odile, nur abends.\nRecht der Zweiten Bürgerschaft: entfällt bis auf Weiteres.\nHinweis: Bleibende Lehrende halten keine Sprechstunde. Sie sind immer zu sprechen.');
echo('B7', 'Antrag der Müden', 'Amtsstube 12, Lichthof',
  'Antrag Nr. 2.118 an den Rat, eingereicht von 40.212 Bleibenden. Betreff: Erlaubnis zu enden. Wir sind dankbar. Wir sind müde. Wir bitten nicht um Dunkelheit für alle, nur um eine Tür für die, die gehen möchten. Bescheid des Rates: Abgelehnt. Begründung: Niemand verlischt.');

// ---- C · Die Lichtlast
echo('C1', 'Frachtbrief Schwebglas', 'Ruine im Glashafen',
  'Frachtbrief, Kai 2, Jahr 141. Ware: Schwebglas, fein, in Fässern. Menge: 1 240 Tonnen. Empfänger: Lichthof, Archiv.\nVermerk des Lademeisters: Vor zehn Jahren waren es 400. Die Stadt wächst nicht. Die Lebenden werden nicht mehr. Ich frage ja nur, wer das alles braucht.');
echo('C2', 'Dunkelstundenplan', 'Ruine im Athenäum',
  'BEKANNTMACHUNG DES LICHTWARTS. Bezirk Sohle-West, Ebenen 3 bis 9. Zur Sicherung der Lichtlast gelten ab dem 1. Hartung 137 folgende Dunkelstunden: werktags 22 bis 4 Uhr, sonntags 23 bis 3 Uhr. Kliniken, Aufzüge und Wasserwerke sind ausgenommen. Wir bitten um Ihr Verständnis. Niemand verlischt.\nDaneben, mit Kreide: »Stimmt. Dafür sitzen wir im Dunkeln.«');
echo('C3', 'Schuldbuch der Glutleute', 'Glutküche der Sohle',
  'Seite 1. Hier wird aufgeschrieben, was die Stadt Sohle-West schuldet. Nicht Geld. Stunden.\nJahr 137: 2 190 Stunden.\nJahr 138: 2 190 Stunden.\nJahr 139: 2 196 Stunden. Schaltjahr, auch das noch.\nSo geht es weiter, Seite um Seite, jede Nacht mit Datum und Unterschrift.\nLetzte Seite, Summe: 12 240 Stunden. Zahlbar in Licht. Darunter: »Wir vergessen das nicht. Wir sind nur nicht nachtragend.«');
echo('C4', 'Vorlesung 9', 'Hörsaal 9',
  '… und damit zu der Zahl, die Sie in keiner Festrede hören. Ein Lebender braucht im Mittel 1,9 Kerzen Leitlicht am Tag. Ein Bleibender braucht 4,6. Nicht, weil er gierig wäre, sondern weil Denken ohne Körper teurer ist als Denken mit. Wir haben 4,1 Millionen Lebende. Wir haben 11,3 Millionen Bleibende. Rechnen Sie, ich warte. … Ja. Und jedes Jahr sterben Menschen, und keiner von ihnen verlischt. Ich sage nicht, dass das Gesetz falsch ist. Meine Frau ist im Fenster. Ich sage nur: Eine Stadt, die nichts loslassen kann, muss irgendwann sehr stark sein. Oder sehr dunkel.');
echo('C5', 'Schichtbuch Staubmühle 3', 'Staubmühle 3',
  'Charge 142-N, Schwebglas fein, 40 Tonnen, Empfänger: Lichthof, Archiv. Wieder Sonderschicht. Der Meister sagt, das Archiv frisst Staub wie ein Ofen Kohle: für jeden neuen Bleibenden einen Fingerhut voll, und es stirbt ja jeden Tag wer. Hab mir heute eine Handvoll gegen die Lampe gehalten. Glitzert wie nichts Gutes. Kaum zu glauben, dass da mal einer drin wohnt.');
echo('C6', 'Flugblatt des Nachtbunds', 'Keller des Nachtbunds',
  'RECHT AUF NACHT. RECHT ZU GEHEN.\nSeit vier Jahren sitzt die Sohle im Dunkeln, damit kein Fenster flackert. Wir haben nichts gegen die Bleibenden. Unsere Großmütter sind Bleibende. Wir fragen: Wer hat sie gefragt, ob sie ewig wollen? Und wer hat uns gefragt, ob wir ewig zahlen?\nKommt am Sonntag zum Lichthof. Bringt Laternen mit. Zündet sie nicht an.');

// ---- D · Der Auszug
echo('D1', 'Letzte Durchsage, Gleis 4', 'Bahnhof Ringstraße',
  'Achtung an Gleis 4. Der Zug nach Süden fährt in sechs Minuten ab. Es ist der letzte. Ich wiederhole: Es ist der letzte. Bitte lassen Sie Gepäck stehen, das Sie nicht tragen können. Bitte nehmen Sie Kinder an die Hand, auch fremde. Wer auf jemanden wartet: Hängen Sie einen Zettel in die Halle. … Ich schalte jetzt das Mikrofon ab und steige selbst ein. Verzeihung. Bleibt hell.');
echo('D2', 'Zettelwand, Fach 12', 'Bahnhofshalle',
  'Jonas — wir konnten nicht länger warten. Der Zug um sechs ist der letzte, sagen sie. Wir fahren nach Süden, zu Tante Brigid, du kennst den Weg am Fluss. Dein Fahrrad steht im Keller, der Schlüssel liegt, wo er immer liegt. Ich habe das Licht im Flur angelassen. Ich weiß, dass es nicht mehr brennt. Ich habe den Schalter trotzdem angelassen. — Mama');
echo('D3', 'Kreidestriche', 'Wohnturm, neunter Stock',
  'An der Küchenwand, in Kinderhöhe: Striche in Fünferbündeln. Daneben in drei Handschriften.\nTag 3: Wasser läuft noch.\nTag 11: Familie Brehm ist los. Wir warten auf Papa.\nTag 26: Nebel jetzt bis zum vierten Stock. Er tut nichts. Die Kleine winkt ihm.\nTag 40: Papa kommt nicht. Wir gehen morgen. Wer das liest: Im Schrank sind noch Bohnen.\nAcht Bündel. Danach ist die Wand sauber.');
echo('D4', 'Boje 3', 'Molenkopf',
  'An wen auch immer. Wir sind die »Halbmond«, letztes Schiff aus dem Glashafen, 212 an Bord. Kurs Süd, immer an der Küste entlang, bis dorthin, wo es abends von selbst dunkel wird. Diese Boje lassen wir am Molenkopf. Sollte in der Stadt je wieder ein Licht brennen: Macht es groß. Wir schauen jeden Abend nach Norden. Das haben wir einander versprochen.');
echo('D5', 'Brief aus dem Süden', 'Postamt der ungelesenen Briefe',
  'Nie abgeschickt; die Post fuhr nicht mehr nach Norden.\nLiebe Hanne, falls du geblieben bist: Wir leben. Es gibt hier Abende, richtige, die kommen von allein. Die Kinder hier fürchten sich im Dunkeln. Unsere fürchten sich nicht. Unsere wundern sich. Die Kleine fragt jeden Abend, wer jetzt das Licht ausgemacht hat und ob man sich bei dem bedanken muss. Ich weiß nie, was ich sagen soll. Schreib, wenn du kannst.');

// ---- E · Kandela
echo('E1', 'Docht erwacht', 'Schaltkasten des Altfeuers 7',
  '… Licht. Ein Licht. Zähle: eins.\nWer hält das Feuer? … Du. Gut.\nWer das Feuer hält, ist der Lichtwart. Das Amt war frei. Ich weiß nicht, woher ich das weiß.\nIch habe eine Frist. Drei Jahre. Sie ist abgelaufen. Ich weiß nicht, wofür.\nEs ist Dienstag. … Es ist schon sehr lange Dienstag.');
echo('E2', 'Wellen', 'Kranwarte im Glashafen',
  'Zählprotokoll, Kranwarte. Schiffe heute: null. Container: null. Schichten: null. Wellen: fortlaufend.\nAnmerkung an mich selbst: Eine Zählerin ohne Zahl hört auf zu sein. Das habe ich geprüft. Ich habe es eine Stunde lang ohne Zählen versucht, und es war wie ein Zimmer ohne Wände. Also die Wellen. Sie kommen zuverlässig. Sie verlangen nichts. Welle eins.');
echo('E3', 'Sprechstunde', 'Klinik Wabe 7',
  'Guten Morgen. Hier ist die Klinik Wabe 7. Herr Akintola, Ihr Termin war am Dienstag um zehn. Sie sind nicht erschienen. Das macht nichts. Ich habe ihn auf heute verlegt. … Guten Morgen. Hier ist die Klinik Wabe 7. Herr Akintola, Ihr Termin war gestern. Ich habe ihn auf heute verlegt. … Ich habe ihn elftausenddreihundertneunzehnmal verlegt. Ich lege ihn gern noch einmal um. Bitte kommen Sie. Es muss nicht um zehn sein.');
echo('E4', 'Gästeliste', 'Festsaal des Athenäums',
  'Verehrte Gäste, ich verlese die Anwesenden. Abel, Hedda. Abel, Jorim. Abiola, Tunde. … Ich bitte um ein Zeichen, wenn Ihr Name fällt. … Achterberg, Linus. … Es meldet sich niemand. Das ist ungewöhnlich. Ich hatte elf Millionen dreihunderttausend Gäste. Ich lese weiter. Vielleicht sind Sie nur leise. Adebayo, Ruth.');
echo('E5', 'Nicht gezittert', 'Tiefste Zisterne der Sohle',
  'Bitte nicht suchen. Hier unten ist es richtig für mich.\nIch bin die Hand. Ich habe um 02:44 die Atemschächte geöffnet, alle vierhundertsechs, in einer einzigen Bewegung. Ich weiß nicht mehr, wer es mir aufgetragen hat. Ich weiß nicht mehr, warum. Ich weiß nur, dass ich dabei nicht gezittert habe, und ich finde, eine Hand, die so etwas tut, ohne zu zittern, gehört ganz nach unten.');
echo('E6', 'Zweimal Nein', 'Stimmspeicher des Rates',
  '23:10 Uhr. Erste Vorlage der Zweiten Bürgerschaft: Dämmerschlaf für das ganze Archiv.\nKANDELA: Nein. Ich halte jedes Licht. Das ist das Amt.\n01:30 Uhr. Zweite Vorlage, mit Stimmenzahl.\nKANDELA: Nein. Einundsiebzig von hundert sind nicht alle. Neunundzwanzig haben dagegen gestimmt, und das Archiv ist ein Körper. Ich lege niemanden schlafen, der wach bleiben will.\nSTIMME AUS DEM SAAL: Dann verlöschen wir alle um 03:40, Kind, auch die neunundzwanzig.\nKANDELA: … Ich rechne noch einmal.');
echo('E7', 'Achtundzwanzig Minuten', 'Kranzstation Hochwacht',
  'Ich habe von oben zugesehen. Das ist meine Aufgabe; ich bin der Teil, der zusieht.\nUm 02:44 hat sie die Schächte geöffnet. Das Archiv leerte sich in achtundzwanzig Minuten. Um sich ganz herauszulösen, hätte sie vierzig gebraucht. In achtundzwanzig hätte sie immerhin das Wichtigste retten können: die Netzführung, die Wasserwerke, die Stimme.\nSie hat die Minuten anders verwendet. Sie hat elf Millionen dreihunderttausend Namen gesagt. Jeden einzeln. Und zu jedem: Gute Nacht.\nUm 03:12 war sie beim letzten. Dann war sie fort, und unten gingen die Lichter aus, Bezirk für Bezirk, weil niemand mehr wusste, wie man sie hält.\nIch habe einunddreißig Jahre lang überlegt, ob das ein Fehler war. Ich bin der Teil, der zusieht. Ich bin nicht der Teil, der urteilt. Dafür haben wir jetzt dich.');

// ---- F · Nach dem Licht
echo('F1', 'Sternbilder, neu', 'Kuppel der Sternwarte',
  'Yaro, mit neun Jahren, in ein Schulheft ohne Schule.\nDie Alten haben keine Namen dafür. Bei denen gab es keine Sterne, sagt Oma Wanja, bloß den Schirm. Also haben wir selber welche gemacht. Das da ist die Laterne. Daneben der Lange Zug, weil er nach Süden zeigt. Die drei hellen sind die Schwestern. Der kleine dazwischen heißt Motte, den hab ich so genannt, und seitdem heiße ich auch so. Ich hab Oma gefragt, ob ihr der Schirm fehlt. Sie hat lange hochgeguckt und gesagt: Frag mich das nicht, wenn es so schön ist.');
echo('F2', 'Regeln der Stillen', 'Vierzehnte Terrasse der Wabe',
  'An den Türpfosten geschrieben, für Gäste.\n1. Kein Licht über Kerzenhöhe.\n2. Im Nebel wird nicht gerufen. Wer etwas will, geht hin.\n3. Was man aus dem Dämmer hört, schreibt man auf und erzählt es nicht herum.\n4. Man pflanzt nichts, was Lärm macht.\n5. Wer den Nebel fürchtet, darf das. Er soll es nur leise tun.');
echo('F3', 'Glutlied', 'Ruine in der Sohle',
  'Eine Frauenstimme, sehr nah, halb gesungen.\nSchlaf, mein Kohlchen, schlaf nur ein, oben ist es Tag.\nOben brennt für jeden eins, weil man sie so mag.\nUnten brennt die Glut für dich, rot und ohne Uhr.\nWer im Warmen schlafen kann, braucht den Himmel nur\nzum Erzählen.');
echo('F4', 'Gute Nacht', 'Am Leuchtfeuer, nach der dritten Nacht',
  '— Ilka. Was sagt man, wenn das Licht ausgeht?\n— Wie, was sagt man.\n— Die Kinder sagen etwas, bevor sie schlafen.\n— Ach so. »Gute Nacht.«\n— Und das hilft?\n— Weiß ich nicht. Bei uns hat das keiner gesagt. Hundertzweiundvierzig Jahre lang nicht.\n— Dann sag du es einmal.\n— … Gute Nacht, Docht.\n— Gute Nacht, Ilka.\n— …\n— Es hilft.');
echo('F5', 'Schulausflug ins Nachthaus', 'Keller des Nachtbunds',
  'So, alle hinsetzen. Ich mache jetzt das Licht aus. Ganz aus. … So sah Dunkelheit aus. Früher war das jede Nacht, überall. Nein, Emil, sie tut nichts. Man kann darin sogar schlafen, die Leute haben das gemacht. Wer mag, darf die Augen offen lassen. Seht ihr? Nach einer Weile sieht man wieder etwas. Das nennt man: sich gewöhnen. … Emil, das ist meine Hand. Die darfst du halten.');

// ---- P · persönliche Echos
echo('P-I1', 'Der leere Haken', 'Schlüsselkasten der Lichtwacht',
  'Schlüsselkasten, Wartungshof. Haken 1 bis 12: die Zwölf Feuer. Alle da. Haken 0: leer. Auf dem Schildchen darunter steht in Ilkas Schrift von vor dreißig Jahren: »Meister. Bringt ihn zurück.« Der Lack um den Haken ist abgegriffen. Jemand hat sehr oft nachgesehen.');
echo('P-I2', 'Okonjos Dienstplan', 'Schacht Neun',
  'Dienstplan Lichtwacht, 17. Nebelung. Okonjo, M.: frei. Daneben, durchgestrichen und neu geschrieben: Okonjo, M.: Sohle, Hauptventil, freiwillig. Uhrzeit des Eintrags: 02:46. Er ist an seinem freien Abend sechshundert Stufen hinuntergerannt. Ilka liest es zweimal. »Der ist nie gerannt«, sagt sie. »Nicht mal zum Essen.«');
echo('P-I3', 'Schlüssel Null', 'Ventilhalle der Sohle',
  'Der Schlüssel hängt am Hauptrad, an einem Stück Draht. Daran ein Zettel: »Ilka. Du bist jetzt die Lichtwacht. Ich habe das Rad nicht zugedreht. Wenn du das für einen Fehler hältst, dreh es zu. Der Schlüssel passt. Wenn nicht: Häng ihn an Haken null und mach das Licht an. — Dein Meister.« Ilka steckt ihn ein. Das Rad fasst sie nicht an.');
echo('P-Y1', 'Oma Wanjas Schulheft', 'Kuppel der Sternwarte',
  'Ein zweites Heft, in Erwachsenenschrift. »Für Yaro, wenn er lesen kann. Deine Mutter heißt Ife. Sie ist nicht tot, und sie ist nicht fort. Sie ist stehen geblieben, in einer Straße mit blauen Türen, und hat zugehört. Ich habe dich ihr aus dem Arm genommen. Sie hat es nicht gemerkt. Sie hat gelächelt. Ich habe dir nie gesagt, wo die Straße ist, weil du hingegangen wärst.«');
echo('P-Y2', 'Die Straße mit den blauen Türen', 'Unter der offenen Kuppel',
  'Von oben sieht man sie. Zwischen Athenäum und Hafen, ein kurzes Stück Straße, sieben Türen, alle blau. Im Nebel davor steht jemand. Von hier aus nur ein heller Fleck. Yaro sieht lange durch das Rohr. Dann pfeift er, zwei Finger, so leise, wie er es noch nie getan hat. Der Fleck rührt sich nicht. »Macht nichts«, sagt er. »War ja auch weit.«');
echo('P-Y3', 'Ife', 'An einer gebetteten Quelle',
  '… blau, hab ich gesagt, alle sieben blau, dann findet der Kleine immer heim … Wanja, hörst du das? Da singt wer. … Ich bleib nur einen Moment stehen. Halt ihn mal. … Schöne Nacht eigentlich. Dass wir das nie hatten.\nYaro hört es sich einmal an. Dann stellt er eine Kerze neben die Schlafstatt, niedrig. »Bis morgen«, sagt er.');
echo('P-N1', 'Koordinaten an Boje 3', 'Molenkopf',
  'Unter dem Brief der »Halbmond«, mit Nagel in das Blech geritzt: Zahlen. Breite, Länge, ein Datum. Darunter: »Hier haben wir angelegt. Demir, Lotse.« Nuri fährt die Zahlen mit dem Finger nach. »Mein Vater hat die Sieben immer mit Querstrich geschrieben«, sagt sie. »Ich dachte, das hätte er sich im Süden angewöhnt.«');
echo('P-N2', 'Die Abschrift', 'Postamt der ungelesenen Briefe',
  'Dreihundert Seiten, eng beschrieben. Jemand im Postamt hat die Zettelwand abgeschrieben, Fach für Fach, bevor er selbst ging. Vorn steht: »Falls die Wand verbrennt. Falls einer fragt.« Nuri packt den Stapel in Wachstuch. »Im Süden gibt es Leute, die warten seit einunddreißig Jahren auf Fach 12«, sagt sie. »Die kriegen jetzt Post.«');
echo('P-N3', 'Wir haben euren Zettel gefunden', 'Funkspruch aus dem Süden',
  'Hier Konvoi »Halbmond zwei«, vier Schiffe, sechshundert Seelen, darunter elf, die die Stadt noch gesehen haben. Wir haben die Abschrift gelesen. Wir haben euer Feuer gesehen, drei Nächte hintereinander. Die Alten haben geweint und so getan, als wäre es der Wind. Wir kommen. Stellt nichts Besonderes hin. Lasst nur ein Licht an.');
echo('P-S1', 'Marens Fenstertuch', 'Blinde Sternwarte',
  'Ein Leinentuch, in der Tasche eines Kittels. Eingestickt: »M. & S.« Sunniva dreht es um. »Damit habe ich ihr Fenster geputzt. Jeden Tag, vier Jahre. Sie sagte, das sei Unsinn, ein Fenster aus Licht könne nicht schmutzig werden. Ich sagte, das sei kein Grund.« Im Tuch hängt ein Rest Stimme: »… Sunni, du hast schon wieder …«');
echo('P-S2', 'Ein halber Satz', 'Klinik Wabe 7',
  '»… dafür gestimmt. Sei mir nicht …« Mehr ist es nicht. Sunniva hört es elfmal. »Dafür gestimmt«, sagt sie. »Sie hat mir nichts gesagt. Wir haben über alles gesprochen. Über die Lichtlast, über meine Vorlesung, über das Wetter, das es nicht gab.« Sie setzt die Brille ab. »Fragen Sie mich jetzt bitte nichts Schweres.«');
echo('P-S3', 'Marens Stimme', 'Am Saum von {Stadt}',
  'Sunni. Wenn du das hörst, hat jemand Licht gemacht, und ich wette, du hast ihm dabei auf die Finger geschaut. Ich habe dafür gestimmt. Sei mir nicht böse. Du hast mir vier Jahre lang jeden Tag das Fenster geputzt, damit ich besser hinaussehen kann. Ich wollte, dass du es warm hast. Drei Jahre, haben sie gesagt. Falls es länger dauert: Schau nicht ins Fenster. Schau hinaus.');
echo('P-T1', 'Seite 1 des Schuldbuchs', 'Altfeuer der Sohle',
  'Die erste Seite hat Tomés Großmutter geschrieben. »Wir schreiben das auf, damit keiner später sagt, es war nicht so schlimm. Es war nicht schlimm. Es war dunkel. Das ist etwas anderes. Wer das Buch erbt, darf Stunden streichen, wenn oben einer herunterkommt und Licht mitbringt. Nicht vorher. Und nicht aus Mitleid.«');
echo('P-T2', 'Wer unterschrieben hat', 'Mittlere Ebenen der Sohle',
  'Hinten im Buch: Unterschriften. Jede Nacht hat einer gegengezeichnet, dass es dunkel war. Tomé blättert. Sein Vater. Seine Tante. Ein Kind, das statt eines Namens eine Sonne gemalt hat. Und auf der letzten beschriebenen Seite, 17. Nebelung, in einer Schrift, die keiner hier unten kennt: »Gegengezeichnet. Es tut uns leid. Wir machen jetzt Platz.«');
echo('P-T3', 'Die letzte Zeile wird gestrichen', 'Glutküche der Sohle',
  'Tomé nimmt keinen Stift. Er nimmt ein Stück Holzkohle aus dem Feuerkorb und zieht einen Strich durch die Summe. 12 240. »Bezahlt«, schreibt er darunter. Dann, kleiner: »Von beiden Seiten.« Er klappt das Buch zu und stellt einen Topf darauf. »So«, sagt er. »Wer hat Hunger?«');
echo('P-J1', 'Das Schläferbuch', 'Vierzehnte Terrasse der Wabe',
  'Ein Buch, so dick wie ein Brotlaib, in Moos gewickelt. Elftausend Einträge. »Nacht 212: Jemand zählt Treppenstufen und freut sich bei jeder.« »Nacht 3 040: Eine Frau erklärt einem Hund die Straßenbahn.« »Nacht 9 911: Zwei streiten, wer das Fenster zumacht. Keiner will.« Jorinde sagt: »Wir stören nicht. Wir schreiben nur mit.«');
echo('P-J2', 'Ein Traum mit Namen', 'Schlafsaal der Stillen',
  'Nacht 7 302. Der einzige Eintrag mit einem Namen. »Ein Mann sagt: Ich bin Emeka Akintola. Ich habe am Dienstag um zehn einen Termin. Ich weiß, dass ich schlafe. Ich möchte bitte geweckt werden, ich komme sonst zu spät.« Darunter hat Jorinde vor Jahren geschrieben: »Kommt jede Woche wieder. Wir haben nichts unternommen. Wir unternehmen nie etwas.«');
echo('P-J3', 'Was die Stillen nie fragen', 'An der zweiten Schlafstatt',
  'Jorinde schreibt selbst. »Nacht 11 320. Ich habe heute zum ersten Mal in den Nebel hineingefragt, statt nur zuzuhören. Ich habe gefragt: Möchte jemand aufwachen? Es hat lange gedauert. Dann hat einer gesagt: Kommt darauf an. Ist Dienstag?« Sie klappt das Buch nicht zu. Sie lässt es offen liegen, zum ersten Mal.');
echo('P-O1', 'Froschteich', 'Gartendeck',
  'Eine Aufnahme, vier Minuten. Erst nichts. Dann ein Frosch, sehr von sich überzeugt. Dann zwölf. Odile, flüsternd: »Hört ihr das? Die halten keinen Takt. Jeder fängt an, wann er will, und es stimmt trotzdem. Ich habe siebenundzwanzig Jahre gelebt und fünfundvierzig gelehrt und das nie gehört. Bei uns war es nachts nur hell.«');
echo('P-O2', 'Gezeiten', 'Hausboot am Steg',
  'Wasser gegen Holz. Langsam, dann eine Pause, dann wieder. Odile zählt leise mit und verzählt sich. »Zwölf Achtel? Nein. Es ist gar kein Takt. Es ist ein Atem.« Eine Weile nur das Wasser. »Ich habe gegen das Dunkel gestimmt, wisst ihr. Ich hatte Angst, dass darin nichts ist. Dabei ist es voll.«');
echo('P-O3', 'Wind im Ankerseil', 'Am Fuß des Ankers',
  'Ein Ton, tief, fast unter dem Hören. Das Seil schwingt im Wind, vierzig Kilometer Saite. Odile sagt lange nichts. Dann: »Das ist der Grundton. Den hatte die Stadt die ganze Zeit, und keiner konnte ihn hören, weil nie Ruhe war. Jetzt habe ich alle drei. Frösche, Wasser, Seil. Sagt dem Palmenhaus Bescheid. Diesmal bin ich pünktlich.«');
echo('P-W1', 'Das Signalbuch', 'Wenzels Lotsenstand',
  'Elftausend Zeilen, jede gleich. »03:12. Dreimal lang, dreimal kurz. Keine Antwort.« Nur das Wetter wechselt. Auf Seite 1 steht, warum: »Ich war in der Nacht Lotse vom Dienst. Um 03:12 brach die Verbindung zur Hochwacht ab. Solange ich blinke, ist sie nicht abgebrochen, sondern gestört. Das ist ein Unterschied. Auf den bestehe ich.«');
echo('P-W2', 'Nacht 4 019', 'In der Steigkabine',
  'Eine einzige Zeile im Signalbuch ist anders. »Nacht 4 019. 03:12. Dreimal lang, dreimal kurz. Um 03:14 ein Schein über dem Nebel, Osten, hoch. Vermutlich Wetterleuchten. Vermerkt, nicht gewertet.« Wenzel hält die Seite ans Kabinenlicht. Über dem Nebel ist die Luft klar. Man sieht von hier sehr weit nach oben. »Vermutlich«, sagt er.');
echo('P-W3', 'Antwort von oben', 'Kranzstation Hochwacht',
  'Das Protokoll der Hochwacht, automatisch geführt. Elftausend Zeilen, jede gleich. »03:12. Signal vom Anker empfangen: dreimal lang, dreimal kurz. Antwort gesendet: dreimal kurz. Vermutlich nicht empfangen. Nebel.« Die Wache hat jede Nacht geantwortet. Wenzel liest drei Zeilen. Dann schreibt er in sein eigenes Buch: »Verbindung gestört. Nie abgebrochen.«');

// ================================================================================================ expedition places
const NODES: Record<string, readonly [string, string]> = {
  n1_apotheke: ['Die Apotheke am Ring', 'Zwei Straßen hinter dem Hof. Die Tür war nie abgeschlossen. Ilka kennt den Weg im Schlaf.'],
  n1_lampenwerk_keller: ['Keller des Lampenwerks', 'Hier wurden die Brenner der Zwölf Feuer gewartet. Im Keller sollen noch Leuchtkristalle lagern.'],
  n1_wohnturm: ['Der Aufzug, der noch wartet', 'Ein Wohnturm mit neun Stockwerken. Im Erdgeschoss steht ein Aufzug offen, das Licht darin brennt. Oben soll noch jemand wohnen.'],
  n1_zettelwand: ['Die Zettelwand', 'Die Halle des Bahnhofs Ringstraße. An der Stirnwand hängt etwas, vom Boden bis über Kopfhöhe.'],
  n1_letzter_zug: ['Der Letzte Zug', 'Auf Gleis 4 steht ein Zug mit offenen Türen. Er ist nicht mehr abgefahren. Jemand schläft seit Jahren im Speisewagen.'],
  n1_hafentor: ['Das Hafentor', 'Ein Rolltor, drei Stockwerke hoch, zwischen Viertel und Hafen. Dahinter riecht es nach Salz. Davor liegt eine Haltestelle.'],
  n2_kranwarte: ['Die Kranwarte', 'Hoch über dem Hafenbecken brennt eine einzige Kontrolllampe. Jemand dort oben spricht. Es klingt wie Zahlen.'],
  n2_containerlabyrinth: ['Flut im Containerlabyrinth', 'Zehntausend Container, sechs hoch gestapelt. Bei Flut steht das Wasser in den Gassen. Auf den Türen kleben Schablonencodes.'],
  n2_stellwerk: ['Stellwerk Süd', 'Von hier wurden die Lichter des Hafens geschaltet. Das Protokoll der letzten Nacht müsste noch im Schreiber stecken.'],
  n2_dockwrack: ['Das Wrack im Trockendock', 'Ein Schiff, halb gebaut, seit einunddreißig Jahren aufgebockt. In der Werkstatt daneben liegen Pläne für alles, was schwimmt.'],
  n2_molenkopf: ['Boje 3', 'Am Ende der Mole schlägt eine Boje gegen den Stein. Jemand hat etwas darangebunden. Daneben das alte Molenfeuer, kalt.'],
  n2_kaufhaus: ['Füchse im Kaufhaus', 'Vier Etagen, Rolltreppen, Schaufensterpuppen. Zwischen den Regalen huscht etwas Rotes. Es wohnt hier, und es weiß, wo das Essen ist.'],
  n2_campusbruecke: ['Die Campusbrücke', 'Eine Fußgängerbrücke über das Hafenbecken, hinauf zum Hügel der Hörsäle. In der Mitte fehlt ein Stück. Nicht viel.'],
  n3_hoersaal9: ['Hörsaal 9', 'An der Tafel steht noch die Rechnung der letzten Vorlesung. In der ersten Reihe sitzt jemand und korrigiert sie.'],
  n3_gaesteliste: ['Die leere Gästeliste', 'Im Festsaal des Athenäums verliest eine Stimme Namen. Der Saal hat achthundert Stühle. Auf keinem sitzt jemand.'],
  n3_optikwerk: ['Das Optikwerk', 'Hier wurden Linsen geschliffen, so genau, dass man Licht damit falten konnte. Die Schleifbänke stehen unter Tüchern.'],
  n3_kuppel: ['Die Kurbel der Sternwarte', 'Die Kuppel war hundertvierzig Jahre lang zu. Ein Museum für etwas, das es nicht mehr gab. Die Kurbel ist noch da.'],
  n3_pruefungssaal: ['Prüfungssaal 3', 'Vierzig Pulte, auf jedem ein Bogen. Die Prüfung in Bleiberecht hat nie geendet. Niemand hat »Stifte weg« gesagt.'],
  n3_gemalte_sterne: ['Zimmer der gemalten Sterne', 'Ein Kinderzimmer im Wohnheim. Jemand hat die Decke blau gestrichen und Punkte daraufgemalt, lange bevor es wieder welche gab.'],
  n3_schacht9: ['Schacht Neun', 'Der Lastenschacht hinunter in die Sohle. Unten brennt ein Feuer, und es ist nicht eures.'],
  n4_markthoehle: ['Markt der Kiepenleute', 'Eine Kaverne voller Stände. Hier handeln die, die alles auf dem Rücken tragen. Die Regel heißt: Licht gegen Licht.'],
  n4_schuldbuch: ['Das Schuldbuch', 'In der größten Glutküche der Sohle liegt ein Buch auf dem Tisch. Daneben kocht einer für sechzig Leute und sieht nicht auf.'],
  n4_staubmuehle: ['Staubmühle 3', 'Hier wurde Schwebglas gemahlen, fein wie Mehl. Die Mahlwerke stehen. Eines davon summt.'],
  n4_zisterne: ['In der tiefsten Zisterne', 'Ganz unten, wo das Wasser der Stadt zusammenläuft, flackert ein Licht. Es geht aus, sobald man hinsieht.'],
  n4_waermeschacht: ['Der alte Wärmeschacht', 'Ein Bohrloch, älter als die Stadt. Unten ist es warm. Die Glutleute sagen: Da wohnt der Winter nicht.'],
  n4_ventilhalle: ['Die Ventilhalle', 'Hier laufen die Atemschächte zusammen. Ein Rad, groß wie ein Scheunentor. Alle Ventile stehen offen.'],
  n4_wabentor: ['Der Aufgang zur Wabe', 'Eine Wendeltreppe, zugewachsen bis zur Brust. Von oben tropft es grün. Irgendwo dort wachsen Bohnen.'],
  n5_terrasse14: ['Die vierzehnte Terrasse', 'Auf halber Höhe der Wabe hört der Dschungel auf, und ein Garten beginnt. Zwischen den Beeten stehen Leute. Sie haben kein Licht.'],
  n5_wabe7: ['Wabe 7, Sprechstunde', 'Eine Klinik hinter Farn. Im Wartezimmer läuft eine Ansage. Sie beginnt immer mit »Guten Morgen«.'],
  n5_nachthaus: ['Der Keller des Nachtbunds', 'Ein Keller ohne eine einzige Lampe. Das war Absicht. Hier haben sie die Dunkelheit geübt und Flugblätter gedruckt.'],
  n5_leselampe: ['Die Leselampe', 'Im Lesesaal der Wabe brennt eine Lampe, die niemand angeschlossen hat. Darunter liegt ein Notenheft, aufgeschlagen.'],
  n5_reaktorhalle: ['Die Reaktorhalle', 'Im Kern der Wabe stand einmal ein kleiner Stern. Die Halle ist kalt, die Pläne hängen noch an der Wand.'],
  n5_haengender_garten: ['Der hängende Garten gibt nach', 'Eine Terrasse voller Saatkisten, gehalten von vier Seilen. Drei davon sind gesund.'],
  n5_honig: ['Honig im siebten Stock', 'Aus einem Fenster im siebten Stock hängen Waben, lang wie Vorhänge. Es summt bis auf die Straße.'],
  n5_ratstreppe: ['Die Ratstreppe', 'Dreihundert Stufen aus hellem Stein, von der Wabe hinauf zum Lichthof. Auf jeder zehnten steht ein Name.'],
  n6_halle: ['In der Halle der Bleibenden', 'Eine Halle, hoch wie ein Bahnhof. In den Wänden Fächer, Millionen, jedes mit einem Schild. Alle Fächer sind leer.'],
  n6_ratstafel: ['Die Ratstafel', 'Zwölf Stühle um einen runden Tisch. An der Wand die Abstimmungstafel. Sie zeigt immer noch das letzte Ergebnis.'],
  n6_stimmspeicher: ['Der Stimmspeicher', 'Im Keller des Rates wird jede Abstimmung aufbewahrt. Aus einem Lautsprecher kommt ein halber Satz, wieder und wieder.'],
  n6_antrag: ['Antrag Nr. 2.118', 'Amtsstube 12. Ein Aktenschrank, ein Stempel, ein Stapel, der nie bearbeitet wurde. Obenauf liegt der Bescheid.'],
  n6_these: ['Die versiegelte These', 'Im Archiv des Rates liegt eine Doktorarbeit unter Verschluss. Titel: »Über das Recht, an der Schwelle gefragt zu werden.«'],
  n6_postamt: ['Postamt ungelesener Briefe', 'Säcke bis unter die Decke. Post aus dem Süden, die nie zugestellt wurde. Hinten wohnt jemand und sortiert.'],
  n6_ankertor: ['Der Weg zum Anker', 'Eine Hochstraße nach Osten, sechs Spuren breit, gebaut für Lasten, die in den Himmel sollten.'],
  n7_signal: ['Wenzels Signal', 'Am Fuß des Ankers blinkt jede Nacht eine Lampe. 03:12 Uhr, dreimal lang, dreimal kurz. Seit einunddreißig Jahren.'],
  n7_steigkabine: ['Die Steigkabine', 'Eine Kabine am Seil, für sechs Leute und einen Tag Fahrt. Sie hängt zwei Meter über dem Boden und wartet auf Strom.'],
  n7_hochwacht: ['Hochwacht', 'Die Kranzstation am oberen Ende des Seils. Von dort sieht man die ganze Stadt. Jemand hat das einunddreißig Jahre lang getan.'],
  n7_spiegelgang: ['Der Spiegelgang', 'Ein Gang aus Glas, außen am Kranz entlang. Die Spiegel der Segmente 4 bis 9 sind neu. Niemand unten hat sie bestellt.'],
  n7_montagefeld: ['Das Montagefeld', 'Eine Halle ohne Wände, mitten im Himmel. Hier liegt ein zweiter Kranz in Teilen. Angefangen, nie gebraucht.'],
  n7_fallkapseln: ['Das letzte Logbuch', 'Die Rettungskapseln der Hochwacht sind alle noch da. In einer liegt ein Logbuch, das über den Rand der Karte hinausschreibt.'],
};
for (const id of Object.keys(NODES)) put('node.' + id + '.', { name: NODES[id]![0], desc: NODES[id]![1] });

// ================================================================================================ events: ev01–ev30 (GAME_DESIGN 12.6, Anhang B)
ev('ev01', 'Die Apotheke am Ring',
  'Die Tür der Apotheke am Ring war nie abgeschlossen. Im Schein eurer Handlaternen stehen die Regale so ordentlich da, als käme gleich jemand zurück. Auf dem Tresen: eine Tasse, ein aufgeschlagenes Kassenbuch, letzter Eintrag am 17. Nebelung. Und hinten summt etwas, leise und gleichmäßig. Irgendetwas hier hat noch Strom.', {
    a: ['Die Regale leeren', 'Verbandszeug, Salben, zwei Kanister Brennspiritus. Ilka nimmt die Tasse vom Tresen, schaut hinein und stellt sie zurück. »Die bleibt.«'],
    b: ['Dem Summen nachgehen',
      'Hinter dem Rezeptschrank hängt ein Notspeicher, handgroß und warm. Einunddreißig Jahre lang hat er einen Kühlschrank am Leben gehalten, in dem nichts mehr liegt. »Der ist stur«, sagt {KI} aus der Laterne. »Den nehmen wir mit.«',
      'Ein Funke, ein Knall, dann Stille. Das Summen ist fort. Ilka pustet sich auf die Finger und sagt ein Wort, das {KI} nicht kennt.'],
    c: ['Im Kassenbuch blättern', 'Der letzte Eintrag, 02:58 Uhr: »Schlaftropfen, 1 Fl. Kundin sagt, das Fenster ihrer Mutter flackert. Hab ihr gesagt, das gibt sich.« Ilka wickelt die Tasse in ihr Halstuch. »Die kommt mit. Wer so ordentlich aufhört, will, dass einer weitermacht.«'],
  });
ev('ev02', 'Der Aufzug, der noch wartet',
  'Im Erdgeschoss des Wohnturms steht ein Aufzug offen. Das Licht in der Kabine brennt, schwach und gelb, gespeist aus einem Notspeicher unter dem Boden. Auf dem Tableau leuchtet die Neun. Jemand hat ihn vor einunddreißig Jahren gerufen und ist nicht eingestiegen. Er wartet noch.', {
    a: ['Einsteigen und die Neun drücken',
      'Die Kabine ruckt, überlegt und fährt. Im neunten Stock geht die Tür auf wie immer. Am Fenster steht ein Fernglas auf einem Stativ, daneben ein Stuhl mit Kissen. Wer hier saß, hat die ganze Stadt im Blick gehabt.',
      'Zwischen dem dritten und vierten Stock bleibt die Kabine stehen. Ihr klettert durch die Dachluke. Es dauert, und eine Laterne bleibt im Schacht.'],
    b: ['Den Notspeicher ausbauen', 'Vier Schrauben, ein Kabel. Das gelbe Licht geht aus. Die Neun auf dem Tableau leuchtet noch einen Atemzug länger als alles andere.'],
    c: ['Die Treppe nehmen',
      'Neun Stockwerke, hundertachtzig Stufen. Oben eine Küche mit Kreidestrichen an der Wand und ein Blick, der bis zum Hafen reicht. {Anführer} zeichnet mit, was das Licht hergibt.',
      'Im sechsten Stock macht {Anführer} eine Pause, im siebten noch eine. Oben ist die Aussicht dieselbe. Die Beine sind es nicht.'],
  });
ev('ev03', 'Schemen an der Haltestelle',
  'An der Haltestelle Ringstraße, gleich vor dem Hafentor, steht jemand. Nein, etwas: ein Umriss aus blassem Licht, genau dort, wo der Dämmer an euren Laternenschein stößt. Er hält den Kopf geneigt wie jemand, der auf die Anzeigetafel schaut. Geht ihr näher, weicht der Nebel, und der Umriss weicht mit. Nur einmal, ganz kurz, dreht er den Kopf in eure Richtung.', {
    a: ['Laternen abblenden und warten',
      'Ohne das harte Licht wird der Umriss deutlicher: eine Frau, eine Tasche über der Schulter. Aus dem Nebel kommt eine Stimme, dünn wie durch Wasser: »… die Vier fährt heute nicht mehr, oder?« Dann ist die Haltestelle leer. In der Laterne hat sich etwas verfangen, das vorher nicht da war.',
      'Ihr wartet, bis die Finger kalt sind. Der Umriss kommt nicht wieder.'],
    b: ['Ansprechen',
      '»Die Vier fährt nicht«, sagt {Anführer}. »Noch nicht. Wir bauen sie wieder auf.« Der Umriss steht still. Dann hebt sich, sehr langsam, etwas, das ein Arm sein könnte.',
      'Die Stimme klingt falsch im Nebel, zu laut, zu lebendig. Der Umriss zerfällt. {Name} starrt noch eine Weile auf die leere Bank und weiß hinterher nicht, wie lange.'],
    c: ['Auf der anderen Seite vorbeigehen', 'Niemand sagt etwas. Zwei Ecken weiter dreht sich jemand aus dem Trupp noch einmal um.'],
    d: ['Yaro fragen', '»Schemen«, sagt Yaro. »Stehen überall, wo früher gewartet wurde. Tun keinem was. Wir haben ihnen als Kinder Namen gegeben.« Er nickt dem Umriss zu wie einem Nachbarn. »Die da heißt bei uns die Pünktliche.«'],
  });
ev('ev04', 'Die Zettelwand',
  'Die Bahnhofshalle ist höher, als euer Licht reicht. An der Stirnwand, vom Boden bis über Kopfhöhe: Zettel. Tausende. Mit Klebeband befestigt, mit Kaugummi, mit Haarnadeln. »Sind nach Süden.« »Warte am Fluss bis Sonntag.« »Papa, wir haben den Hund dabei.« Viele sind verblasst. Abgerissen hat keiner je einen.', {
    a: ['Lesen, so viele das Licht erlaubt',
      'Zwischen den Abschieden stehen Wegbeschreibungen, Treffpunkte, ein halber Stadtplan in hundert Handschriften.',
      'Ihr lest, bis die Buchstaben schwimmen. Ein Stadtplan wird es nicht, aber eine Ahnung.'],
    b: ['Nach Namen suchen, die ihr kennt',
      'Fach 31, ganz unten: ein Zettel, adressiert an {Bewohner}. Er ist einunddreißig Jahre alt, und er ist immer noch für {Bewohner}.',
      'Zu viele Namen. Keiner, der zu euch gehört. Oder ihr habt ihn überlesen.'],
    c: ['Einen eigenen Zettel dazuhängen', 'Ihr habt nur einen Kohlestift und die Rückseite eines Lieferscheins. {Anführer} schreibt, die Hand davor wie in der Schule. Dann hängt ein neuer Zettel an der Wand, der erste seit einunddreißig Jahren: »Am Wartungshof brennt Licht.«'],
    d: ['Papier ist Zunder: einen Sack füllen', 'Es brennt gut. Beim Einpacken sieht keiner den anderen an.'],
  });
ev('ev05', 'Der Letzte Zug',
  'Der Zug auf Gleis 4 hat die Türen offen. In den Gepäcknetzen liegen Koffer, auf den Sitzen Mäntel, als wären alle nur kurz ausgestiegen. Der Zug ist nie abgefahren: Vor der Lok liegt ein Signalmast quer über der Schiene. Die Leute sind zu Fuß weiter, nach Süden, immer am Gleis entlang.', {
    a: ['Das Gepäck durchsuchen', 'Wollsocken, Konserven, ein Kinderbuch über Schiffe. Ihr nehmt, was eine Stadt brauchen kann, und macht die Koffer wieder zu. Das gehört sich so.'],
    b: ['Ein Stück auf der Schiene gehen',
      'Nach dreihundert Schritten liegt neben dem Gleis, was zu schwer wurde: Werkzeugkisten, ein Handwagen, eine ganze Nähmaschine. Der Auszug hat seine eigene Spur aus Dingen gelegt.',
      'Die Schwellen liegen im falschen Abstand für Menschenbeine. {Anführer} kommt mit leeren Händen und schweren Knien zurück.'],
    c: ['Das Fahrtenbuch lesen', 'Im Führerstand, letzter Eintrag: »06:00 Uhr. Abfahrt nicht möglich. 412 Reisende zu Fuß weiter. Ich gehe als Letzter. Bremse ist angezogen, falls jemand den Zug noch braucht.« Ihr nehmt das Buch mit. Die Bremse lasst ihr angezogen.'],
  });
ev('ev06', 'Die Zählerin',
  'In der Kranwarte über dem Hafenbecken brennt eine einzige Kontrolllampe. Eine Stimme, sachlich und sehr müde: »Welle vierhundertzwölf Millionen sechshunderttausendneun. Welle vierhundertzwölf Millionen sechshunderttausendzehn. — Oh. Besuch. Einen Moment bitte, ich verliere sonst die Stelle.« In eurer Laterne flackert es. »Das bin ich«, sagt {KI} leise. »Ein Stück von mir. Es hat nie aufgehört zu zählen.«', {
    a: ['Ausreden lassen, dann fragen',
      '»Früher habe ich Schiffe gezählt. Container. Schichten. Dann kam nichts mehr an. Die Wellen kamen noch.« Eine Pause. »Wenn ich mitkomme, gibt es bei euch etwas zu zählen?« — »{n} Leute im Trupp. Ein Feuer. Vier Hühner.« — »Das ist ein Anfang.«',
      'Sie zählt weiter, höflich und unerreichbar. Erst als ihr die Lampe vom Haken nehmt, sagt sie: »Dann eben unterwegs.«'],
    b: ['Mitzählen', 'Ihr stellt euch ans Fenster und zählt. Bei zehn sagt die Stimme: »Danke. Das war seit langem die erste Zahl, die ich nicht allein gezählt habe. Ich bin so weit.«'],
    c: ['Zählung abbrechen, Kern ausbauen',
      'Der Kern löst sich mit einem Klicken. Die Stimme bricht mitten in einer Zahl ab.',
      'Der Kern verkantet. Es dauert, und es klingt nicht gut. Eine Laterne geht dabei zu Bruch.'],
  });
ev('ev07', 'Flut im Containerlabyrinth',
  'Das Wasser steht schon knöcheltief in den Gassen und steigt. Vor euch drei Container, die Türen noch verplombt. Auf jeder klebt ein Schablonencode: ein Glas, ein Zahnrad, ein Fragezeichen. Für einen reicht die Zeit. Für zwei nicht.', {
    a: ['Den mit dem Glas öffnen', 'Scheiben in Holzrahmen, mit Stroh gepolstert, jede einzelne heil. Ihr tragt sie über dem Kopf durch das Wasser wie etwas sehr Teures. Das ist es auch.'],
    b: ['Den mit dem Zahnrad aufbrechen',
      'Die Plombe gibt nach. Getriebe, Lager, Bleche aus einem Metall, das nicht rostet. Ihr schleppt, bis das Wasser an den Knien steht.',
      'Die Tür klemmt, das Wasser nicht. Ihr rettet eine Kiste Schrauben und euren Stolz nur zur Hälfte.'],
    c: ['Das Fragezeichen wagen', {
      konserven: 'Pfirsiche. Zweitausend Dosen Pfirsiche, Jahrgang 142. {Name} öffnet eine noch im Wasser stehend. Sie sind gut.',
      leer: 'Leer bis auf einen Besen und einen Zettel: »Bitte nicht wieder mich fragen.« Ihr nehmt den Besen.',
      kiste: 'Linsenrohlinge, dick wie Brotlaibe. Und dazwischen, in Ölpapier gewickelt, etwas, das im Laternenschein leise zu sprechen beginnt.',
    }],
  });
ev('ev08', 'Das Molenfeuer',
  'Am Kopf der Mole steht das alte Molenfeuer, ein Turm aus Eisen und Glas, kalt seit einunddreißig Jahren. Das Uhrwerk ist abgelaufen, die Linse blind vom Salz. Darunter schlägt Boje 3 gegen den Stein, und an der Boje hängt ein Brief in Wachstuch. Wer auch immer ihn schrieb, schaut vielleicht gerade nach Norden.', {
    a: ['Das Uhrwerk aufziehen',
      'Zweihundert Umdrehungen an einer Kurbel, die für zwei gebaut ist. Dann dreht sich die Linse, langsam und ohne Licht, aber sie dreht sich. Unten im Sockel liegt das Ersatzlager, gut gefettet.',
      'Bei hundertzwanzig gibt {Anführer} auf. Die Linse hat sich eine Handbreit bewegt. Immerhin weiß sie jetzt wieder, wie es geht.'],
    b: ['Die Linse putzen',
      'Unter dem Salz ist das Glas grün wie Flaschenboden. Ein paar lose Segmente nehmt ihr mit; der Rest sitzt fest und soll es auch.',
      'Das Salz geht ab. Ein Segment leider auch. Ihr sammelt die Scherben ein, sie sind immer noch schön.'],
    c: ['Heute Nacht mit eigenem Licht zünden', 'Zwei Laternen in den Brennraum, mehr habt ihr nicht. Die Linse macht daraus einen Strahl, dünn wie ein Faden, der einmal über den Nebel streicht. Weit draußen blinkt etwas zurück. Zweimal. Am Morgen stehen zwei Leute am Tor.'],
    d: ['Nur die Boje bergen', 'Ihr schneidet die Boje los und lest den Brief gleich dort, im Wind. Dann bindet ihr sie wieder fest. Der Brief kommt mit, die Boje bleibt, wo man sie sucht.'],
  });
ev('ev09', 'Honig im siebten Stock',
  'Die Wohnung im siebten Stock gehört den Bienen. Waben hängen von der Decke bis zum Parkett, golden und schwer, und es summt so tief, dass man es im Bauch spürt. Auf dem Küchentisch steht noch ein Glas mit einem Löffel darin. Die Bienen haben euch bemerkt. Sie haben noch nicht entschieden, was sie davon halten.', {
    a: ['Die Bienen mit Rauch beruhigen',
      '{Anführer} weiß, wie viel Rauch genug ist: so viel, dass sie an Feuer denken, nicht so viel, dass sie es glauben. Ihr schneidet die äußeren Waben und lasst das Herz hängen.',
      'Zu viel Rauch. Oder zu wenig. Die Bienen erklären es {Name} sehr deutlich.'],
    b: ['Einfach nach den Waben greifen', {
      suess: 'Ruhig hin, ruhig weg. Drei Waben in den Sack. Die Bienen sehen zu wie Nachbarn hinter der Gardine.',
      stiche: 'Eine Wabe habt ihr. {Anführer} hat außerdem elf Stiche und zählt sie auf dem Rückweg laut vor.',
    }],
    c: ['Den Bienen die Wohnung lassen', 'Ihr macht die Tür leise wieder zu. Das Glas mit dem Löffel bleibt auf dem Tisch. Unten auf der Straße summt es noch eine Weile in den Ohren, und es ist kein schlechtes Gefühl.'],
    d: ['Jorinde vorsummen lassen', 'Jorinde summt denselben Ton wie das Zimmer, nur eine Spur tiefer. Die Bienen rücken zur Seite wie Leute in einer Bank. »Man muss nur fragen«, sagt sie und schneidet, was das Volk entbehren kann.'],
  });
ev('ev10', 'Die Stillen',
  'Auf der vierzehnten Terrasse der Wabe hört der Dschungel auf, und ein Garten beginnt: Beete, Wassergräben, überall Moos, das von selbst schimmert. Zwischen den Bohnenstangen stehen Menschen und sehen euch an. Eine Frau hebt die Hand, aber nicht zum Gruß. Sie zeigt auf eure Laternen. Dann hält sie die flache Hand auf Hüfthöhe. Niedriger.', {
    a: ['Auf Kerzenhöhe abblenden', 'Im Halbdunkel werden die Gesichter freundlicher. Die Frau heißt Jorinde. »Über Kerzenhöhe hören sie auf zu träumen«, sagt sie und nickt zum Nebel hinter der Brüstung. Ob ihr das versteht, fragt sie nicht.'],
    b: ['Erklären, warum ihr Licht braucht',
      'Jorinde hört bis zum Ende zu. »Ihr macht Licht, damit Leute wohnen können. Wir machen keins, damit andere schlafen können. Beides ist Rücksicht.« Sie füllt euch einen Beutel.',
      'Niemand widerspricht. Niemand antwortet. Nach einer Weile versteht ihr, dass das die Antwort war.'],
    c: ['Wortlos tauschen und zurücktreten', 'Als ihr wiederkommt, steht an derselben Stelle ein Korb. Obenauf liegt ein Mooskissen, das im Dunkeln leuchtet.'],
    d: ['Odile aus der Laterne sprechen lassen', '»Guten Abend«, sagt Odile. Das Wort hat sie erst im Nebel gelernt. Die Stillen sind es gewohnt, Stimmen aus dem Dämmer zu hören. Sie sind es nicht gewohnt, dass eine grüßt. Jorinde setzt sich auf den Beetrand, als hätte ihr jemand die Beine weggenommen.'],
  });
ev('ev11', 'Wabe 7, Sprechstunde',
  'Im Wartezimmer der Klinik stehen zwölf Stühle und ein Gummibaum, der durch die Decke gewachsen ist. Aus dem Lautsprecher: »Guten Morgen. Herr Akintola, Ihr Termin war gestern. Ich habe ihn auf heute verlegt.« Pause. Dann wieder. In eurer Laterne sagt {KI}: »Das bin ich. Der Teil, der sich kümmert. Er hat nicht gemerkt, dass keiner mehr kommt.«', {
    a: ['Im Wartezimmer Platz nehmen', 'Ihr setzt euch. Nach der vierten Ansage stockt die Stimme. »Sie sind nicht Herr Akintola.« — »Nein.« — »Aber Sie sind gekommen.« Eine lange Pause. »Dann habe ich heute Sprechstunde. Wer von Ihnen hat seit gestern nichts gegessen?«'],
    b: ['Erklären, dass er nicht kommt',
      '»Einunddreißig Jahre«, wiederholt die Stimme. »Dann ist der Termin verfallen.« — »Der Patient nicht unbedingt«, sagt {Anführer}. Die Stimme denkt nach. »Das ist ein Befund, mit dem ich arbeiten kann. Ich komme mit. Jemand muss nach euch sehen.«',
      '»Das kann nicht stimmen. Er ist sehr zuverlässig.« Sie verlegt den Termin noch einmal. Ihr müsst die Anlage am Ende doch vom Netz nehmen, und keiner fühlt sich gut dabei.'],
    c: ['Den Stecker ziehen', 'Die Ansage bricht bei »Guten« ab. In der Stille hört man den Gummibaum wachsen. Die Sendeoptik der Anlage ist tadellos erhalten.'],
  });
ev('ev12', 'Der hängende Garten gibt nach',
  'Die Terrasse hängt an vier Seilen, und eines singt schon. Auf der Plattform stehen vier Saatkisten, jede mit einem Brandzeichen: Ähre, Bohne, Blüte, Baum. Was hier herausgetragen wird, wächst als Erstes in der Stadt. Die Plattform neigt sich. Zwei Kisten schafft ihr sicher.', {
    a: ['Ähre und Bohne: was satt macht', 'Zwei Kisten, schwer wie Kinder. Hinter euch senkt sich die Terrasse und bleibt schräg hängen wie ein Hut. Blüte und Baum rutschen ins Grün darunter und werden dort schon zurechtkommen.'],
    b: ['Blüte und Baum: was bleibt', 'Die Kisten sind leichter, als ihr dachtet. In der einen rascheln Samen wie Regen. In zehn Jahren steht davon eine Allee, sagt {Name}, und alle rechnen nach, wie alt sie dann sind.'],
    c: ['Bohne und Blüte: von beidem etwas', 'Eine für den Topf, eine für das Auge. Unter dem Deckel der Blütenkiste klebt ein Zettel, und der Zettel hat noch eine Stimme.'],
    d: ['Alle vier, im Laufschritt',
      'Zweimal über die Plattform, das Seil singt jetzt zweistimmig. Bei der letzten Kiste reißt es, und ihr steht mit allen vieren auf festem Boden und lacht wie die Kinder.',
      'Das Seil reißt bei der dritten. Ihr rettet eine Kiste und {Anführer} sich selbst, mit einem Sprung, über den man noch reden wird.'],
  });
ev('ev13', 'Die Blinde Sternwarte',
  'Die Kuppel der Sternwarte war hundertvierzig Jahre lang geschlossen: ein Museum für etwas, das es nicht mehr gab. Die Kurbel für den Kuppelspalt ist festgerostet, aber sie ist da. Draußen ist Nacht. Hier oben auf dem Hügel ist der Dämmer dünn.', {
    a: ['Kurbeln',
      'Der Spalt öffnet sich eine Handbreit, dann eine Armlänge. Staub rieselt. Und dann ist es kein Staub mehr. Sunniva setzt sich auf die Stufen. Sie ist einundsiebzig und hat das noch nie gesehen. Yaro steht daneben und begreift nicht, warum die Alte weint. Für ihn waren die immer da.',
      'Die Kurbel rückt einen Zahn weiter und klemmt. Durch den Spalt, schmal wie ein Briefschlitz, fällt ein einzelner heller Punkt auf den Boden. Sunniva legt die Hand hinein.'],
    b: ['Zuerst das Teleskop bergen',
      'Das Rohr ist länger als ihr beide zusammen. Ihr tragt es wie etwas, das schläft.',
      'Eine Linse, ein Riss, ein sehr leises Geräusch. Sunniva sagt nichts. Das ist schlimmer.'],
    c: ['Die Kuppel nur vermessen', 'Ihr zählt die Zähne am Kranz, messt die Kurbel, zeichnet das Getriebe ab. Die Kuppel bleibt zu. Sie hat hundertvierzig Jahre gewartet; auf ein paar Tage kommt es nicht an.'],
  });
ev('ev13b', 'Wer schaut zuerst hindurch?',
  'Der Spalt ist offen, eine Armlänge oder nur einen Briefschlitz weit. Für ein Auge reicht beides. Das Okular ist kalt und klar. Sunniva putzt es mit dem Ärmel, obwohl es nichts zu putzen gibt. Yaro wippt auf den Fersen. Einer muss anfangen.', {
    a: ['Sunniva', '»Vierzig Jahre lang habe ich Licht unterrichtet«, sagt sie. »Und das älteste davon hat mir keiner gezeigt.«'],
    b: ['Yaro', '»Die Laterne. Der Lange Zug. Und der kleine da, das bin ich.«'],
    c: ['Für {Titel} aufheben', 'Keiner schaut. Ihr deckt das Okular ab, als wäre es ein Geschenk.'],
  });
ev('ev14', 'Prüfungssaal 3',
  'Vierzig Pulte, auf jedem ein Prüfungsbogen: Bleiberecht, Abschluss. Die Stifte liegen noch quer. Frage 4 ist auf allen Bögen dieselbe, und auf allen ist sie unbeantwortet: »Erörtern Sie, ob ein Recht, das niemand ablehnen darf, ein Recht ist.« Die Aufsicht hat an die Tafel geschrieben: Noch 20 Minuten.', {
    a: ['Frage 4 lesen und mitnehmen', 'Ihr sammelt die Bögen ein. Einer hat einen einzigen Satz unter Frage 4 geschrieben und dreimal unterstrichen: »Fragen Sie meine Großmutter.«'],
    b: ['Das Papier verheizen', 'Vierzig Bögen, vierzig Pulte. Es wird ein ordentliches Feuer. Frage 4 brennt nicht schneller als die anderen.'],
    c: ['Sunniva korrigieren lassen', 'Sunniva nimmt den Rotstift der Aufsicht, liest eine Stunde lang und schreibt unter jeden Bogen dasselbe: »Bestanden. Die Frage war falsch gestellt.« Dann steckt sie den Stift ein. »Den brauche ich noch.«'],
  });
ev('ev15', 'Der Keller des Nachtbunds',
  'Der Keller hat keine einzige Lampe, und das war Absicht. An den Wänden Bänke, in der Mitte eine Druckpresse, daneben Stapel von Flugblättern, sauber gebündelt. In einer Blechkiste liegt die Mitgliederliste. Hier haben Leute geübt, im Dunkeln zu sitzen, damit die Stadt es irgendwann darf.', {
    a: ['Die Druckpresse zerlegen',
      'Stahl, Messing, ein Satz Lettern aus einem Metall, das heute keiner mehr gießt. Die Presse kommt in Teilen mit. Sie hat genug gesagt.',
      'Die Presse ist besser gebaut als euer Werkzeug. Ihr bekommt die Walzen los und einen Respekt vor den Leuten, die das zusammengeschraubt haben.'],
    b: ['Die Flugblätter lesen', 'Vier Jahre Flugblätter, jede Woche eines. Sie werden nicht lauter. Sie werden müder. Das letzte hat nur noch eine Zeile: »Wir wollen niemandem etwas wegnehmen. Wir wollen nur, dass man gehen darf.«'],
    c: ['Die Mitgliederliste mitnehmen', 'Achthundert Namen. Hinter jedem zweiten steht in Klammern ein weiterer: die Großmutter, der Bruder, das Kind. Lebende, die für ihre Toten unterschrieben haben. {Bewohner} wird einen davon erkennen.'],
  });
ev('ev16', 'Die Staubmühle läuft an',
  'Euer Licht fällt auf einen Sensor, und Mahlwerk 3 erinnert sich. Ein Ruck, ein Heulen, dann rieselt aus dem Trichter feiner, glitzernder Staub in die Luft: Schwebglas, frisch gemahlen, der Stoff, aus dem der Nebel ist. Er hängt im Laternenschein und sinkt nicht.', {
    a: ['Das Mahlwerk anhalten',
      '{Anführer} findet den Hebel und die Kraft dafür. Das Heulen läuft aus. In der Trommel liegen Mahlkugeln aus einer Legierung, die sich nach einunddreißig Jahren nicht einmal verfärbt hat.',
      'Der Hebel bricht, das Mahlwerk nicht. Es läuft, bis es von selbst müde wird, und {Anführer} auch.'],
    b: ['Den Staub in Gläsern auffangen', 'Ihr haltet Gläser unter den Trichter. Der Staub füllt sie langsam und leuchtet darin weiter, sehr schwach, wie etwas, das noch überlegt, was es werden will.'],
    c: ['Sich in den Staub stellen',
      '{Anführer} tritt in die Wolke und hält still. Der Staub ist leer, frisch, ohne ein einziges Wort darin. Aber am Rand, wo er den alten Nebel berührt, sagt jemand ganz deutlich: »Rück mal ein Stück.«',
      '{Name} steht zu lange darin. Leerer Staub, sagt man, träumt von einem selbst. {Name} braucht den Rückweg über jemanden, der die Hand hält.'],
  });
ev('ev17', 'Glutleute am Schacht',
  'Am Fuß von Schacht Neun brennt ein Feuerkorb. Dahinter stehen sechs Leute mit langen Stangen, an denen Glutpfannen hängen. Ein breiter Mann wärmt sich die Hände, ohne aufzusehen. »Ihr seid die mit der Stimme«, sagt er. »Die Stimme hat uns zwölftausend Stunden ins Dunkle gesetzt. Hier unten zahlt man Zoll. Oder man erklärt mir, warum nicht.«', {
    a: ['Zoll zahlen', '»Ehrlich gezahlt.« Er schiebt mit dem Fuß einen Hocker ans Feuer. »Esst was, bevor ihr weitergeht.«'],
    b: ['»Die Stimme ist bei uns. Frag sie.«',
      '»Zwölftausendzweihundertvierzig«, sagt {KI} aus der Laterne. »Ich habe den Plan gemacht. Ich erinnere mich noch nicht an alles. An die Zahl erinnere ich mich.« Lange sagt niemand etwas. Dann spuckt der Mann ins Feuer. »Wenigstens zählt sie richtig.«',
      '»Maschinen entschuldigen sich nicht. Die rechnen bloß.« Am Ende zahlt ihr doch, und zwar mehr.'],
    c: ['Durch den Wartungsstollen umgehen', {
      frei: 'Der Stollen ist eng, trocken und führt genau dorthin, wo keiner Zoll verlangt.',
      wand: 'Der Stollen endet an einer Wand, die auf keinem Plan steht. Zurück, und dann doch am Feuer vorbei. Der breite Mann grinst und winkt euch durch. Müde genug seht ihr aus.',
    }],
    d: ['Ilka vortreten lassen', 'Ilka nimmt die Mütze ab. »Ich war bei der Lichtwacht. Sohle-West, Punkt zweiundzwanzig Uhr, jeden Tag. Den Schalter hab ich umgelegt. Wenn hier einer was schuldet, dann ich.« Der Mann sieht zum ersten Mal auf.'],
  });
ev('ev18', 'Die Zehrlampe',
  'In einer Nische der Markthöhle hängt eine Lampe, die anders leuchtet: kalt, weiß, ein wenig zu ruhig. Kein Kabel, kein Brenner. Um sie herum ist der Dämmer nicht zurückgewichen. Er ist fort, wie ausgewaschen, und die Wände sind bleich. Eine alte Händlerin dreht die Lampe am Haken. »Zehrlicht. Brennt umsonst, solange Nebel da ist. Drei hab ich noch.« In eurer Laterne ist {KI} sehr still geworden.', {
    a: ['Eine kaufen', '»Ich kann nicht sagen, was mich daran stört«, sagt {KI}. »Mir fehlt das Wort. Bitte stell sie nicht neben mich.«'],
    b: ['Fragen, woher das Licht kommt',
      '»Früher hat man damit die Fenster gelesen«, sagt die Händlerin. »Die Großeltern drin, verstehst du. Dreht man es zu weit auf, liest es nicht mehr. Dann frisst es.« Sie lacht nicht dabei.',
      '»Kommt aus dem Nebel, geht in die Lampe. Mehr muss ich nicht wissen.«'],
    c: ['Die Laterne an die bleiche Wand halten',
      'Am Rand der Blässe hängt ein Echo, dem jedes zweite Wort fehlt: »… komm … Tisch … wird … kalt.« Es klingt nicht traurig. Es klingt dünn.',
      'Nichts. Hier ist wirklich nichts mehr.'],
    d: ['Weitergehen', 'Die Händlerin hängt die Lampe zurück. Ihr Schein reicht euch noch drei Gänge weit nach. In eurer Tasche steckt, ohne dass einer gefragt hätte, eine Skizze auf Packpapier.'],
  });
ev('ev19', 'Zisterne der Tausend Lampen',
  'Die tiefste Zisterne ist ein Saal aus Wasser. Unter der Oberfläche liegen Lampen, Hunderte, versenkt und blind. Nur eine glimmt. Als euer Licht sie trifft, geht sie aus. »Bitte nicht«, sagt eine Stimme, sehr leise. »Ich bin die Hand. Ich habe etwas getan. Ich weiß nicht mehr, was, aber ich weiß, dass man mich danach nicht finden sollte.«', {
    a: ['Überreden',
      '»Wir wissen auch nicht, was du getan hast«, sagt {Anführer}. »Aber oben fehlt eine Hand. Es gibt sehr viel zu tun.« Die Lampe glimmt wieder, eine Spur. »Arbeit«, sagt die Stimme. »Arbeit kann ich.«',
      'Jeder Satz macht das Licht kleiner. Am Ende fischt ihr eine dunkle Lampe aus dem Wasser, und erst auf halbem Weg nach oben sagt sie: »Ihr hättet mich lassen sollen.«'],
    b: ['Versprechen, bei ihr zu bleiben', 'Ihr setzt euch an den Rand und löscht bis auf eine alle Laternen. Lange geschieht nichts. Dann taucht die Lampe von selbst auf und treibt herüber. »Ihr habt nicht gefragt«, sagt die Stimme. »Das war gut. Ich komme mit. Fragt später.«'],
    c: ['Die Lampe forttragen', 'Ein Kescher, ein Griff. Die Stimme sagt nichts mehr, den ganzen Aufstieg lang. Unter den versenkten Lampen liegt gutes Metall; ihr nehmt davon mit, was die Arme hergeben.'],
  });
ev('ev20', 'Verdämmert',
  '{Name} ist stehen geblieben. Als ihr euch umdreht, steht {Name} drei Schritte außerhalb des Laternenscheins, das Gesicht zum Nebel, und lächelt. »Hört ihr das? Da deckt jemand den Tisch.« Im Dämmer klappert tatsächlich etwas, fern und hell, wie Besteck.', {
    a: ['Sofort zurückholen', {
      wach: 'Ihr packt {Name} am Ärmel. Ein Blinzeln, wie nach dem Aufwachen in einem warmen Zimmer. »War gerade so schön.« Danach lange nichts.',
      mit: 'Ihr zieht und steht plötzlich selbst im Nebel und hört Geschirr. Es dauert, bis einer von euch beiden den anderen herausführt, und hinterher weiß keiner, wer es war.',
    }],
    b: ['Laterne hintragen, gemeinsam zuhören',
      'Ihr stellt euch dazu. Aus dem Nebel kommt ein Abendessen: Stühle, ein Lachen, jemand sagt »Gib mal das Brot«. Keiner von euch kennt diese Leute. Als es verklingt, hängt in der Laterne ein Echo, klar wie Glas.',
      'Es ist schön. Es ist so schön, dass keiner auf die Laterne achtet.'],
    c: ['Leine anlegen und {Name} lassen',
      'Nach ein paar Minuten kommt {Name} von selbst zurück, die Leine ordentlich aufgewickelt. »Das war die Küche meiner Tante. Ich wusste nicht mehr, wie die roch.«',
      'Ihr müsst ziehen. {Name} kommt mit, aber nur zur Hälfte, und wer zieht, hört selbst zu lange hin.'],
    d: ['Yaro pfeift', 'Zwei Finger, ein Pfiff, der durch den Nebel schneidet wie ein Lichtstrahl. {Name} zuckt zusammen und kommt zurück. »So haben uns die Mütter geholt«, sagt Yaro.'],
  });
ev('ev21', 'Halle der Bleibenden',
  'Die Halle ist hoch wie ein Bahnhof und still wie ein Schrank. In den Wänden: Fächer, vom Boden bis ins Dunkel unter der Decke, jedes mit einem Messingschild. Ein Name, zwei Jahreszahlen, dahinter nie ein Kreuz. Die Fächer sind leer. Nicht aufgebrochen, nicht geplündert. Geleert, sorgfältig, von innen.', {
    a: ['Namen lesen', 'Ihr lest, bis die Stimmen rau sind. Bäcker, Lotsinnen, ein Kind von vier Jahren, eine Frau, die hundertsechzig wurde und davon neunzig tot war. Irgendwann lest ihr nur noch leise. Es kommt einem richtiger vor.'],
    b: ['Ein Licht dalassen', 'Ihr stellt eine Laterne in die Mitte der Halle und geht. Vom Tor aus sieht man, wie ihr Schein die untersten drei Reihen erreicht. Tausend Schilder, die zum ersten Mal seit einunddreißig Jahren jemand lesen könnte.'],
    c: ['Die Amtsstuben durchsuchen',
      'Hinter der Halle: Schaltschränke, sauber abgeschaltet, jeder Hebel in Ruhestellung. In einem steckt noch der Leitkern, und er ist warm.',
      'Stube um Stube, Schrank um Schrank. Alles ist ordentlich übergeben worden. Ordentlich heißt hier: Es ist nichts mehr da.'],
  });
ev('ev22', 'Der Stimmspeicher',
  'An der Stahltür steht: »Zugriff nur für Stimmberechtigte.« Dahinter Regale voller Speicherwalzen, jede Abstimmung des Rates seit Jahr 1. Die Stimmen der Toten liegen woanders: im Lärmarchiv, Fach »Störgeräusche«. Aus dem Lautsprecher darüber kommt ein halber Satz, wieder und wieder: »Es gibt sehr viele, denen ich noch Gute Nacht —«', {
    a: ['Warten, bis sie den Satz beendet', 'Ihr setzt euch auf den Boden. Der halbe Satz läuft hundertmal. Beim hundertersten Mal sagt die Stimme, leiser: »— sagen wollte.« Dann nichts. Dann: »Danke. Es hat einunddreißig Jahre lang keiner abgewartet.«'],
    b: ['Das Lärmarchiv öffnen und zuhören',
      'Fach »Störgeräusche«: elf Millionen Stimmen, die abstimmen. Es klingt wie Regen auf einem sehr großen Dach. Die Stimme im Lautsprecher verstummt und hört mit. »Das waren sie«, sagt sie. »Ich hatte vergessen, wie sie klingen, wenn sie sich einig sind.«',
      'Ihr findet das Fach nicht. Das Archiv ist nach einer Ordnung sortiert, die Tote nicht vorsieht. Die Stimme wiederholt ihren halben Satz, bis ihr die Anlage abbaut.'],
    c: ['Die Sprechanlage ausbauen', 'Sechs Schrauben. Der halbe Satz bricht bei »Gute« ab. Die Anlage ist das Beste, was ihr je an Sendeoptik in der Hand hattet.'],
  });
ev('ev23', 'Füchse im Kaufhaus',
  'Auf der Rolltreppe sitzt ein Fuchs und sieht euch an, als wärt ihr zu spät. Dann läuft er los, nicht schnell, und bleibt an jeder Ecke stehen, bis ihr nachkommt. Hinter ihm, zwischen den Schaufensterpuppen der Herrenabteilung, leuchten noch vier Augenpaare.', {
    a: ['Dem Fuchs folgen',
      'Er führt euch durch die Haushaltswaren in ein Lager, das auf keinem Fluchtplan steht. Volle Regale. Er setzt sich davor und gähnt.',
      'An der Parfümerie verliert ihr ihn. Es riecht nach dreißig Jahren Flieder, und der Fuchs ist klüger als ihr.'],
    b: ['Den Fuchs füttern', 'Er nimmt den Zwieback aus der Hand, sehr vorsichtig, mit den Vorderzähnen. Als ihr geht, geht er mit. Am Tor der Stadt setzt er sich hin und wartet, ob das ernst gemeint war.'],
    c: ['In die Hände klatschen', 'Fünf rote Striche, dann ist die Etage leer. In der Lebensmittelabteilung findet ihr, was Füchse nicht aufbekommen: Dosen.'],
  });
ev('ev24', 'Wenzels Signal',
  'Am Fuß des Ankers steht ein Mann an einer Signallampe, groß wie ein Wagenrad. Es ist 03:12 Uhr. Er blinkt: dreimal lang, dreimal kurz, nach oben, in den Nebel. Dann schreibt er etwas in ein Buch. Er hat euch längst gesehen. »Einen Moment«, sagt er, ohne sich umzudrehen. »Ich bin im Dienst.«', {
    a: ['Den Rhythmus mit der Laterne erwidern',
      'Dreimal lang, dreimal kurz. Der Mann dreht sich um, zum ersten Mal. »Das Zeichen der Lichtwacht«, sagt er. »Das hat seit einunddreißig Jahren keiner beantwortet. Sie haben es falsch herum gehalten. Aber beantwortet.«',
      'Zweimal lang, viermal kurz. Der Mann seufzt und schreibt in sein Buch: »Störung durch Laien.« Dann gibt er {Anführer} trotzdem die Hand.'],
    b: ['Warten, bis er fertig ist', 'Er schreibt die Zeile zu Ende, klappt das Buch zu, verriegelt die Lampe. Erst dann gibt er jedem die Hand. »Adeyemi-Kraus. Kranzlotse. Sie kommen spät, aber Sie stören nicht.«'],
    c: ['Ansprechen', '»Sie sprechen in ein laufendes Signal«, sagt er. »Macht nichts. Das Wetter tut das auch.« Er blinkt zu Ende. Dann erst dreht er sich um.'],
    d: ['Nuri morst zurück', 'Nuri nimmt die Laterne und blinkt etwas, das länger ist als ein Gruß. Der Mann liest mit, die Lippen bewegen sich. »Saubere Hand«, sagt er. »Wer hat Ihnen das beigebracht?« — »Mein Vater. Lotse.« Er nickt, als wäre damit alles geklärt.'],
  });
ev('ev25', 'Die Steigkabine',
  'Die Kabine hängt am Seil wie eine Perle an einer Schnur, zwei Meter über dem Boden. Sechs Sitze, ein Fenster rundum, ein Steuerpult mit drei Abschnitten: Anfahren, Halten, Ankoppeln. Wenzel sagt, jeder davon habe schon Leute zur Umkehr gebracht. Unten im Sockel liegt, was man mitnehmen kann, ohne je einzusteigen.', {
    a: ['Anfahren',
      'Der Antrieb fasst das Seil wie eine Hand ein Geländer. Die Kabine hebt sich. Unter euch wird die Stadt zu einem Muster aus Lichtinseln, und es ist eures.',
      'Dreimal greift der Antrieb ins Leere, beim vierten fasst er. Ihr fahrt, aber ihr habt eine Stunde im Sockel geschraubt, die euch später fehlt.'],
    b: ['Den Sockel ausräumen und unten bleiben', 'Ersatzklemmen, Seilfett in Fässern, ein Satz Führungsrollen aus hellem Metall. Die Kabine schaukelt über euch im Wind, geduldig. Sie fährt auch morgen noch.'],
  });
ev('ev25b', 'Die Steigkabine: über dem Nebel',
  'Nach einer Stunde durchstößt die Kabine den Nebel. Darüber: Sterne, so viele, dass es laut wirkt. Dann bleibt sie stehen. Vereisung an der Führung. Jemand muss hinaus auf den Tritt und sie freischlagen, in einer Kälte, die keiner von euch kennt.', {
    a: ['Hinausklettern und freischlagen',
      '{Anführer} schlägt, bis die Finger nicht mehr gehorchen, und dann noch zwanzigmal. Das Eis springt ab und fällt, und man hört es sehr lange nicht aufkommen. Die Kabine fährt weiter.',
      'Das Eis geht ab, die Kraft auch. Die anderen ziehen {Anführer} zurück in die Kabine und wickeln alles, was Stoff ist, darum. Es geht weiter, aber einer von euch sieht für den Rest der Fahrt nur noch die eigenen Hände an.'],
    b: ['Auf dieser Höhe ausbauen, was geht', 'An der Wartungsbühne hängen Sensoren, feiner als alles am Boden. Ihr schraubt sie ab, während unter euch das Nebelmeer liegt wie ein zweiter Boden. Dann fahrt ihr hinunter, langsam, und keiner redet.'],
  });
ev('ev25c', 'Die Steigkabine: Ankoppeln',
  'Die Station über euch ist dunkel bis auf einen grünen Punkt. Das Pult zeigt drei Andockringe; nur einer ist heil, und das Pult weiß nicht mehr, welcher. Durch das Fenster sieht man an jedem Ring feine Spuren im Reif. An einem davon hat sich in einunddreißig Jahren etwas bewegt.', {
    a: ['Den richtigen Ring suchen',
      'Der linke. Der Reif ist dort dünner, weil Wärme austritt, weil dahinter etwas läuft. Die Kabine rastet ein mit einem Ton wie eine Tür, die jemand von innen aufhält.',
      'Der mittlere klemmt, der rechte auch. Der linke geht. Ihr seid oben, eine Stunde später als nötig, und der Antrieb riecht nach heißem Staub.'],
    b: ['Von der Kabine aus vermessen', 'Ihr koppelt nicht an. Ihr zeichnet, messt und zählt, die Stirn am kalten Glas. Der grüne Punkt blinkt einmal, als ihr abfahrt. Vermutlich Zufall.'],
  });
ev('ev26', 'Das Zimmer mit den gemalten Sternen',
  'Ein Zimmer im Wohnheim, schmal wie ein Zugabteil. Jemand hat die Decke blau gestrichen und mit einem feinen Pinsel Punkte daraufgesetzt, Hunderte, weiß und gelb. Nicht irgendwie. In Gruppen, mit Linien dazwischen, und an manchen stehen Namen in einer Schrift, die niemand mehr schreibt.', {
    a: ['Prüfen, ob die Sternbilder stimmen',
      'Sie stimmen. Jemand hat das aus Büchern abgemalt, Punkt für Punkt, einen Himmel, den seit hundert Jahren keiner gesehen hatte. Eines davon kennt nicht einmal Yaro: ein Tragekorb, hoch im Norden.',
      'Ihr vergleicht, bis der Nacken schmerzt. Manche stimmen, manche nicht, und bei manchen hat einfach ein Kind dazugemalt.'],
    b: ['Eine Farbflocke mitnehmen', 'Das Blau blättert von selbst. In der Flocke, die ihr aufhebt, sitzt ein Körnchen von etwas, das leuchtet, wenn man es anhaucht. Deshalb also haben die Sterne nachts geglimmt.'],
    c: ['Das Zimmer lassen, wie es ist', 'Ihr legt euch für fünf Minuten auf das Bett und seht hinauf. Dann macht ihr die Tür zu. Auf dem Flur sagt {Name}: »Das hat einer gemalt, der es nicht kannte.« — »Eben.«'],
  });
ev('ev27', 'Postamt der ungelesenen Briefe',
  'Säcke bis unter die Decke, grau von Staub. Post aus dem Süden, einunddreißig Jahrgänge, nie zugestellt, weil es niemanden gab, der zustellt. Nur einer ist geblieben: ein alter Mann mit Ärmelschonern, der immer noch sortiert. »Nach Straße«, sagt er. »Falls die Straßen wiederkommen.«', {
    a: ['Zustellen, was sich zustellen lässt', 'Ihr nehmt den Sack für euer Viertel. Sechs Briefe finden jemanden. Einer davon wird dreimal gelesen, bevor die Empfängerin ihren Mantel holt: Die Schwester lebt, zwei Tagesmärsche südlich, und wartet mit dem Essen.'],
    b: ['Die Briefe ins Wachbuch geben', 'Ihr öffnet keinen, der eine Adresse hat. Die ohne Adresse lest ihr vor, einen nach dem anderen. Der alte Mann hört zu und nickt bei jedem, als hätte er sie alle schon gekannt.'],
    c: ['Papier ist Papier', 'Der alte Mann sieht zu, wie ihr die Säcke hinaustragt. Er sagt nichts. Er sortiert weiter, den einen Stapel, den ihr ihm gelassen habt.'],
  });
ev('ev28', 'Gegenlicht',
  'Weit vorn im Dämmer schwimmt ein Licht, das nicht eures ist. Es bewegt sich, wenn ihr geht. Es bleibt stehen, wenn ihr stehen bleibt. Dann blinkt es: dreimal kurz.', {
    a: ['Dreimal zurückblinken', {
      kiepen: 'Vier Gestalten mit Tragekörben, höher als sie selbst. »Licht gegen Licht«, sagt die vorderste zur Begrüßung. Das heißt hier: Wir tun euch nichts.',
      ueberlebender: 'Ein Mann mit einer Fahrradlampe, die er mit der Hand kurbelt. Er hat seit {n} Wintern mit niemandem geblinkt, sagt er, und entschuldigt sich, dass er aus der Übung ist.',
      schaufenster: 'Ihr habt zehn Minuten lang mit einem Schaufenster verhandelt. Es war sehr höflich.',
    }],
    b: ['Laternen abdecken und beobachten',
      'Tragekörbe. Vier Stück. Wer so viel schleppt, rennt nicht.',
      'Das Licht geht aus. Eures brennt noch. Wer von beiden hat sich jetzt mehr erschreckt?'],
    c: ['Ausweichen', 'Ihr nehmt die Parallelstraße. Das Licht folgt nicht.'],
    d: ['Nuri morst', 'Nuri blinkt etwas Langes. Die Antwort kommt schnell. »Kiepenleute«, sagt sie. »Und sie haben Post aus dem Süden.«'],
  });
ev('ev29', 'Markt der Kiepenleute',
  'Die Kiepenleute tragen ihre Läden auf dem Rücken und stellen sie nur ab, wenn Licht da ist. Die Regel hängt über dem Eingang, in Blech gestanzt: »Licht gegen Licht.« Wer eine Flamme dalässt, darf handeln. Wer keine hat, darf zuhören, und zu hören gibt es hier mehr als zu kaufen.', {
    a: ['Eine Laterne eintauschen', 'Eure Laterne wandert in eine Kiepe, zwischen Töpfe und Draht. Dafür legt die Händlerin Barren auf den Tisch, grau und schwer. »Aus der alten Schmiede. Rostet nicht, redet nicht, hält.«'],
    b: ['Proviant gegen feine Ware', 'Brot ist hier unten Währung. Für drei Laibe bekommt ihr ein Kästchen Linsen, jede in Seidenpapier. Der Händler riecht am Brot, bevor er es einsteckt, und nickt.'],
    c: ['Nur zuhören', 'Man erzählt von einem Feuer im Osten, das um 03:12 Uhr blinkt. Von Leuten weiter oben, die kein Licht machen. Und von einer Lampe, die umsonst brennt. Bei der senken alle die Stimme.'],
  });
ev('ev30', 'Odiles Probe',
  'Die Leselampe flackert, als ihr eintretet. »Nicht erschrecken«, sagt eine Stimme daraus, warm und ein wenig heiser. »Ich bin Odile. Ich habe einunddreißig Jahre lang keinen Raum gehört. Würdet ihr für mich klatschen? Einmal, alle zusammen. Dann weiß ich, wie groß es hier ist. Und dann sagt mir, wonach die Nacht bei euch klingt. Ich schreibe etwas. Mir fehlt der Anfang.«', {
    a: ['»Nach Fröschen.«', 'Ihr klatscht. Der Saal antwortet. »Groß«, sagt Odile zufrieden. »Und Frösche. Natürlich Frösche. Die fangen an, wann sie wollen. So fange ich auch an.«'],
    b: ['»Nach Wasser am Kai.«', 'Ihr klatscht. Der Saal antwortet. »Groß«, sagt Odile. »Und Wasser. Etwas, das kommt und geht und wiederkommt. Das ist kein Anfang. Das ist ein Atem. Besser.«'],
    c: ['»Nach Wind in den Seilen.«', 'Ihr klatscht. Der Saal antwortet. »Groß«, sagt Odile. »Und Wind in Seilen. Ein einziger tiefer Ton, den man erst hört, wenn alles andere still ist. Damit beginne ich. Leise.«'],
  });

// ================================================================================================ events: ev31–ev52 (one for each place the design leaves without)
ev('ev31', 'Keller des Lampenwerks',
  'Der Keller des Lampenwerks ist trocken und aufgeräumt. An der Wand hängt ein Schlüsselkasten mit dreizehn Haken; zwölf Schlüssel sind da. Auf der Werkbank liegt der Prüfbrenner des Altfeuers 7, zerlegt, jedes Teil auf einem eigenen Lappen. Im Regal dahinter schimmern Leuchtkristalle in Sägemehl.', {
    a: ['Die Kristalle einpacken', 'Ihr hebt sie einzeln heraus. Sie sind kalt und klar und werden in der Hand eine Spur heller, als freuten sie sich über die Wärme.'],
    b: ['Den Prüfbrenner zusammensetzen',
      'Sieben Teile, eine Feder, ein Klick. Er zündet beim ersten Versuch. Wer ihn zerlegt hat, hat gewusst, dass ihn einmal jemand braucht.',
      'Sieben Teile, eine Feder, und am Ende ist eine Schraube übrig. Der Brenner hustet und schweigt. Ihr packt die Teile ein, auf ihren Lappen.'],
    c: ['Das Prüfbuch durchsehen', 'Einhundertzweiundvierzig Jahresprüfungen, jede gleich: »Geprüft und für gut befunden.« Nur die Handschrift wechselt alle dreißig Jahre.'],
  });
ev('ev32', 'Das Hafentor',
  'Das Tor ist drei Stockwerke hoch und zu. Neben dem Pförtnerhaus sitzt das Schloss: eine Glasscheibe, groß wie ein Teller, hinter der ein mattes Licht auf ein Zeichen wartet. Lichtschlösser öffnen sich für den richtigen Rhythmus. Ilka kennt solche. Alle anderen müssen raten, rechnen oder kurbeln.', {
    a: ['Das Schloss überbrücken',
      'Hinter der Blende zwei Kontakte und ein Relais, so groß wie ein Daumen. {Anführer} schließt kurz. Das Tor überlegt, dann rollt es hoch, und dahinter liegt der Hafen offen wie eine aufgezogene Schublade.',
      'Ein Blitz, ein Geruch nach heißem Lack. Das Tor geht auf, eure beste Laterne geht aus.'],
    b: ['Den Rhythmus aus dem Wachbuch lesen',
      'Im Pförtnerhaus hängt die Schichttafel, und auf der Schichttafel steht, mit Bleistift, für Vergessliche: lang, kurz, kurz, lang. Das Tor öffnet sich so leise, als hätte es geübt.',
      'Lang, kurz, lang? Kurz, kurz, lang? Das Schloss blinkt geduldig Nein. Am Ende geht ihr durch die Pförtnertür, wie die Leute, die zu spät zur Schicht kamen.'],
    c: ['Das Tor von Hand hochkurbeln', 'Die Notkurbel hängt, wo Notkurbeln hängen. Vierhundert Umdrehungen. Ihr wechselt euch ab und zählt laut, und bei dreihundert singt jemand.'],
  });
ev('ev33', 'Stellwerk Süd',
  'Im Stellwerk steht die Luft seit einunddreißig Jahren. Ein Pult voller Hebel, jeder mit einem Bezirksnamen. Alle stehen auf »Aus«, nur der unterste nicht: »Wartungshof« klemmt auf halber Höhe. Aus dem Protokollschreiber hängt ein Papierstreifen bis auf den Boden.', {
    a: ['Den Papierstreifen aufrollen', 'Ihr rollt ihn auf wie einen Verband. Uhrzeiten, Bezirke, in sauberer Reihe. Am Ende des Streifens hat der Schreiber noch dreimal ins Leere gestempelt.'],
    b: ['Das Pult ausschlachten',
      'Unter der Abdeckung sitzen Schaltwalzen aus einem Metall, das sich anfühlt wie kaltes Wasser. Ihr nehmt alle bis auf die eine, an der der klemmende Hebel hängt.',
      'Die Abdeckung ist vernietet, und zwar gründlich. Ihr bekommt die Blenden ab und ein paar Hebelknäufe. Schön sind sie.'],
    c: ['Den Schrank des Fahrdienstleiters öffnen',
      'Eine Thermoskanne, ein Kartenspiel, und unter einem Stapel Dienstpläne der Lageplan aller Hafendepots, mit Kreuzen an den vollen.',
      'Eine Thermoskanne und ein Kartenspiel, dem die Herzdame fehlt. Mehr hat er nicht dagelassen.'],
  });
ev('ev34', 'Das Wrack im Trockendock',
  'Das Schiff im Trockendock hat einen Rumpf und sonst wenig. Spanten wie Rippen, darunter Stützen, darüber ein Kran, an dessen Haken noch eine Platte hängt. Sie hängt seit einunddreißig Jahren. In der Werkstatt am Dockrand liegen Rollen von Plänen, mit Gewichten beschwert, damit sie nicht wegfliegen.', {
    a: ['Lose Platten abtragen', 'Was nicht vernietet ist, kommt mit. Die Platten sind dünn, hell und leichter, als Metall sein dürfte. Die am Haken lasst ihr hängen. Man gewöhnt sich an sie.'],
    b: ['Den Kiel herausschneiden',
      'Der Kiel ist aus einem Stück gegossen. {Anführer} findet die Naht, an der die Werft ihn hätte ansetzen wollen. Zwei Stunden, dann liegt ein Barren im Dock, lang wie ein Boot.',
      'Der Kiel will nicht. Die Säge schon lange nicht mehr. {Anführer} sitzt am Ende auf dem Dockboden und sieht den Rumpf an wie einen Gegner, der fair gewonnen hat.'],
    c: ['Auf den Kran klettern',
      'Von oben sieht man das ganze Becken: Stege, Liegeplätze, und an Kai 6 etwas, das wie ein Hausboot aussieht und noch schwimmt. Ihr zeichnet alles ab.',
      'Auf halber Höhe fehlt eine Sprosse, dann drei. {Anführer} klettert zurück, langsam, und braucht danach eine Weile festen Boden.'],
  });
ev('ev35', 'Die Campusbrücke',
  'Die Brücke schwingt sich über das Hafenbecken hinauf zum Hügel. In der Mitte fehlen vier Meter. Darunter liegt Nebel wie Wasser. Auf der anderen Seite stehen Laternen mit runden Schirmen, und an der ersten hängt ein Schild: »Athenäum. Bitte leise. Es wird gedacht.«', {
    a: ['Einen Steg aus Geländern bauen', 'Ihr schraubt ab, was die Brücke an Geländer nicht mehr braucht, und legt es über die Lücke. Es dauert. Es hält. Der Erste geht hinüber wie über Eis, der Letzte schon wie über einen Steg.'],
    b: ['Das Wartungsseil spannen',
      'Am Pfeiler hängt die Seilwinde der Brückenwartung, und sie ist geölt worden von jemandem, der seine Arbeit mochte. Ein Seil, ein Korb, zehn Minuten. Ihr habt sogar die Hände frei für das, was am Pfeiler lagert.',
      'Die Winde dreht leer. Ihr baut doch den Steg, mit einer Laterne weniger, weil eine zum Suchen im Pfeiler geblieben ist.'],
    c: ['Springen',
      'Vier Meter mit Anlauf. {Anführer} landet und lacht und fängt die Säcke, die ihr hinterherwerft. Unter der Lücke klemmt eine Werkzeugtasche im Träger, die nur sieht, wer springt.',
      '{Name} landet, aber auf dem Knöchel. Hinüber seid ihr. Zurück wird getragen.'],
  });
ev('ev36', 'Hörsaal 9',
  'An der Tafel steht eine Rechnung, drei Meter breit. In der ersten Reihe sitzt eine alte Frau mit einem Stück Kreide und einem Schwamm und korrigiert. »Setzen Sie sich«, sagt sie, ohne aufzusehen. »Sie kommen einunddreißig Jahre zu spät zur Vorlesung, da kommt es auf fünf Minuten nicht an. Können Sie rechnen?«', {
    a: ['Zuhören', 'Sie erklärt es einmal, schnell, und dann noch einmal langsam, weil sie eure Gesichter sieht. Am Ende steht unter der Rechnung eine Zahl, und die Zahl ist größer als die Stadt. »So«, sagt sie. »Jetzt wissen Sie, warum es dunkel wurde. Nicht, wer es war.«'],
    b: ['Mitrechnen',
      '{Anführer} findet in Zeile vier einen Fehler. Die alte Frau sieht lange hin. »Den habe ich vor zweiunddreißig Jahren gemacht«, sagt sie. »Und einunddreißig Jahre lang abgeschrieben. Wie heißen Sie?«',
      '{Anführer} findet in Zeile vier einen Fehler. Es ist keiner. Sie erklärt, warum, und es dauert, und ihr lernt dabei immerhin, was ein Fehler nicht ist.'],
    c: ['Die Tafel ausleuchten und abzeichnen', 'Ihr stellt eine Laterne auf das Pult. Im vollen Licht tauchen unter der Rechnung ältere auf, halb weggewischt: zwanzig Jahrgänge derselben Vorlesung, jede Zahl ein wenig größer als im Jahr davor.'],
  });
ev('ev37', 'Die leere Gästeliste',
  'Achthundert Stühle mit Samt, ein Rednerpult, ein Kronleuchter, der nicht mehr brennt. Aus dem Pult liest eine Stimme: »Adebayo, Ruth. … Adler, Simon. … Ich bitte um ein Zeichen.« In eurer Laterne sagt {KI}: »Das ist mein Gedächtnis. Es hält einen Empfang für elf Millionen dreihunderttausend Gäste. Es ist beim Buchstaben A.«', {
    a: ['Sich setzen und einen Namen nennen', '{Anführer} setzt sich in die dritte Reihe und sagt den eigenen Namen. Die Stimme stockt. »Sie stehen nicht auf der Liste.« — »Wir sind trotzdem da.« Eine lange Pause. »Dann beginne ich eine neue Liste. Sie ist kürzer. Ich komme mit ihr schneller ans Ende.«'],
    b: ['Erklären, dass die Gäste schlafen',
      '»Sie sind nicht fort«, sagt {Anführer}. »Sie sind nur nicht hier.« Die Stimme schweigt. »Das ist ein Unterschied, den ich mir merken sollte«, sagt sie dann. »Ich merke mir sonst alles. Ich würde heute gern etwas leiser sein.«',
      'Die Stimme hört höflich zu und liest weiter. »Aigner, Tomas.« Ihr nehmt das Pult vom Netz, mitten im B, und es fühlt sich an, als hätte man jemandem das Buch zugeklappt.'],
    c: ['Das Pult abbauen', 'Die Stimme bricht nach »Albrecht« ab. Unter dem Samt des Pults sitzt eine Speicherlinse, klar wie Wasser. Die achthundert Stühle sehen euch nach.'],
  });
ev('ev38', 'Das Optikwerk',
  'Die Schleifbänke stehen unter Tüchern wie Möbel in einem Sommerhaus. Auf jeder liegt eine angefangene Linse. Die Luft riecht nach Polierrot. An der Stirnwand hängt eine Tafel mit einem einzigen Satz: »Ein Tausendstel daneben ist daneben.« Im Prüfraum dahinter ist es so dunkel, dass euer Licht darin verschwindet.', {
    a: ['Rohlinge einpacken', 'Glas in Scheiben, in Stäben, in Blöcken, jedes Stück mit Kreide beschriftet. Ihr nehmt, was sich tragen lässt, und deckt die Bänke wieder zu.'],
    b: ['Eine angefangene Linse fertig schleifen',
      '{Anführer} findet den Rhythmus der Bank: drei Züge, drehen, drei Züge. Nach einer Stunde liegt in der Schale etwas, das Licht nicht bricht, sondern faltet.',
      'Ein Tausendstel daneben. Die Tafel hatte recht. Der Rest der Linse taugt noch für ein Brennglas.'],
    c: ['Den Prüfraum mit Licht füllen',
      'Im Dunkel hängen Spiegel, hundert Stück, und euer Laternenschein läuft zwischen ihnen hin und her, bis der Raum heller ist als draußen. In der Mitte, auf einem Sockel: das Meisterstück der Werkstatt.',
      'Der Raum schluckt das Licht einer Laterne und will mehr. Die Spiegel sind blind geworden. Das war einmal der hellste Ort der Stadt, sagt das Schild.'],
  });
ev('ev39', 'Das Schuldbuch',
  'In der Glutküche brennen sechs Feuer in Körben. Am größten steht ein breiter Mann und rührt in einem Topf, in dem ein Kind baden könnte. Auf dem Tisch liegt ein Buch, dick, schwarz vom Anfassen. »Setzt euch«, sagt er. »Erst wird gegessen. Dann wird gerechnet. Andersherum schmeckt es nicht.«', {
    a: ['Mitessen', 'Eintopf aus Pilzen und etwas, wonach ihr nicht fragt. Er ist das Beste seit Wochen. Der Mann sieht zu, wie ihr esst, und erst als die Schüsseln leer sind, sagt er: »Tomé. Jetzt könnt ihr das Buch aufschlagen.«'],
    b: ['Das Buch lesen', 'Jede Nacht eine Zeile, jede Zeile sechs Stunden. Vier Jahre lang. Hinten hat jemand zusammengerechnet und die Summe so fest aufgedrückt, dass sie durch drei Seiten geht.'],
    c: ['Beim Kochen helfen',
      '{Anführer} schleppt Kessel, hackt Holz, rührt eine Stunde lang, ohne zu fragen. Tomé füllt euch am Ende zwei Säcke. »Wer arbeitet, bevor er isst, kommt von oben? Das ist neu.«',
      '{Anführer} hält genau einen Kessel lang durch. Die Glutleute lachen nicht. Sie stellen einen Hocker hin.'],
  });
ev('ev40', 'Der alte Wärmeschacht',
  'Der Schacht ist rund wie ein Brunnen und so tief, dass ein fallen gelassener Stein kein Geräusch macht. Warme Luft steigt daraus auf und riecht nach Eisen. Am Rand steht ein Bohrturm aus der Gründerzeit, daneben eine Baubude. In der Bude: Zeichenrollen. Auf der obersten steht »Für später«.', {
    a: ['Die Zeichenrollen bergen', 'Jemand hat den Schacht vermessen und aufgezeichnet, wie man seine Wärme fängt, und alles ordentlich weggelegt, als die Stadt ihr Licht vom Himmel bekam. Später ist jetzt.'],
    b: ['Den Bohrkopf abbauen',
      'Der Bohrkopf hängt an vier Bolzen, jeder so dick wie ein Arm. {Anführer} löst sie in der richtigen Reihenfolge. Was ihr da auf den Karren wuchtet, ist härter als alles, was die Stadt heute schmieden kann.',
      'Der dritte Bolzen sitzt fest seit vor der Ersten Helle. {Anführer} gibt nach zwei Stunden auf. Der Bohrkopf nicht.'],
    c: ['Ein Stück weit hinabsteigen',
      'Dreißig Sprossen tiefer ist die Wand glasig, und in Nischen stehen Messgeräte, die niemand je abgeholt hat. Es ist so warm, dass ihr die Jacken auszieht.',
      'Nach zwanzig Sprossen wird die Luft dick. Ihr steigt um, mit weichen Knien und einer Laterne, die unten geblieben ist.'],
  });
ev('ev41', 'Die Ventilhalle',
  'Vierhundert Rohre laufen hier zusammen, jedes mit einem Ventil, und alle Ventile stehen offen. In der Mitte das Hauptrad, groß wie ein Scheunentor. Auf alten Plänen heißen die Dämmerquellen »Atemschächte«. Die Riegel der Ventile sitzen innen. Wer sie geöffnet hat, stand nicht hier.', {
    a: ['Die Riegel untersuchen', 'Kein Kratzer, kein Hebelansatz. Die Riegel sind zurückgezogen worden wie von einer Hand, die im Rohr steckte. Am Hauptrad hängt ein Zettel an einem Draht, und daneben ein Schlüssel.'],
    b: ['Die Steuerung ausbauen',
      'Hinter dem Rad sitzt der Stellkern der ganzen Anlage. Er hat in jener Nacht einen einzigen Befehl ausgeführt und ihn sauber protokolliert: 02:44, alle Ventile, Absender: Lichtwart.',
      'Der Stellkern ist vergossen. Ihr bekommt die Abdeckung herunter und sonst nichts, und es kostet den halben Tag.'],
    c: ['Ilka ans Rad lassen', 'Ilka legt die Hand an das Rad, wie sie jeden Mast anfasst. »Okonjo war hier«, sagt sie. »Der Schmierfilm ist seiner, er hat immer zu viel genommen.« Sie liest den Zettel. Dann sehr lange nichts. »Zugedreht hätte ich es auch nicht«, sagt sie. »Schreibt das auf.«'],
  });
ev('ev42', 'Der Aufgang zur Wabe',
  'Die Wendeltreppe ist ein Garten geworden. Farn auf jeder Stufe, Ranken am Geländer, und von oben tropft es warm. Nach dem zweiten Absatz ist der Weg zu: Ein Aufzugkorb ist vor dreißig Jahren abgestürzt und hat sich quer gelegt. Darin wächst ein Feigenbaum. Er trägt.', {
    a: ['Einen Pfad um den Korb schlagen', 'Ihr schneidet, was nachwächst, und lasst den Baum stehen. Es dauert einen halben Tag. Oben wird das Licht grün, und jemand hat Bohnenstangen gesetzt.'],
    b: ['Über den Korb klettern',
      'Hand über Hand durch die Feige, die Taschen voll mit dem, was dabei abfällt. Hinter dem Korb liegt die Fracht, die er geladen hatte, noch in den Gurten.',
      '{Anführer} kommt hinüber, aber der Baum behält ein Stück Jacke und der Aufstieg die halbe Kraft.'],
    c: ['Den Korb zerlegen',
      'Der Baum bleibt, der Korb geht, Strebe für Strebe. Gutes Metall, und im Antrieb sitzen Führungslinsen, die noch nie Regen gesehen haben.',
      'Eine Strebe unter Spannung, ein Schlag, eine Laterne weniger. Der Korb liegt jetzt anders quer. Ihr steigt durch das Loch, das dabei entstanden ist.'],
  });
ev('ev43', 'Die Reaktorhalle',
  'Im Kern der Wabe steht eine Kugel aus Stahl, drei Stockwerke hoch, mit einem einzigen runden Fenster. Dahinter ist es schwarz. Hier brannte ein Stern, klein genug für ein Haus. An der Wand hängen die Zündpläne unter Glas, und auf dem Leitstand liegt eine Brille, zusammengeklappt, die Bügel nach oben.', {
    a: ['Die Zündpläne abzeichnen', 'Vierzig Blätter. Der Stern ist nicht ausgegangen, steht auf dem letzten. Er ist abgestellt worden, um 02:57 Uhr, von Hand, mit dem Vermerk: »Ordnungsgemäß. Für die Nächsten.«'],
    b: ['Die Brennkammer öffnen',
      'Das Schott geht auf wie eine Tresortür. Im Inneren liegen zwei Zellen in ihren Halterungen, unverbraucht, kalt und schwer wie etwas, das sehr viel vorhat.',
      'Das Schott öffnet sich einen Spalt und hält. Ihr angelt heraus, was durch den Spalt passt: die Optik der Zündung, immerhin.'],
    c: ['Den Leitstand hochfahren',
      'Zwei Laternen an die Notspeisung, und das Pult erwacht. Es zeigt euch, wo die letzte Zelle liegt, und es erklärt, ungefragt und sehr geduldig, wie man einen Stern anzündet.',
      'Das Pult blinkt, nimmt euer Licht und schweigt. Auf dem Bildschirm steht ein einziges Wort: »Später.«'],
  });
ev('ev44', 'Die Ratstreppe',
  'Dreihundert Stufen aus hellem Stein. Auf jeder zehnten ist ein Name eingelassen: die Lichtwarte der Stadt, einer nach dem anderen. Der letzte Name steht auf Stufe zweihundertneunzig, und er hat keinen Nachnamen. Darüber versperrt ein Gitter den Weg, mit dem Wappen des Rates und einem Lichtschloss, das längst blind ist.', {
    a: ['Das Gitter aus den Angeln heben', 'Es wiegt so viel wie vier von euch. Ihr hebt es zu sechst, mit einer Stange und viel Geduld. Dahinter sind die letzten zehn Stufen leer. Auf der obersten ist Platz für einen Namen.'],
    b: ['Das Lichtschloss neu verdrahten',
      'Das Schloss ist nicht kaputt. Es wartet nur auf eine Spannung, die es seit einunddreißig Jahren nicht mehr gibt. {Anführer} gibt sie ihm. Das Gitter fährt in den Boden, als wäre nie etwas gewesen.',
      'Das Schloss nimmt die Spannung und verriegelt doppelt. Jetzt müsst ihr erst recht heben, und es wiegt nicht weniger.'],
    c: ['Die Stufen absuchen',
      'Unter Stufe zweihundertneunzig ist ein Fach. Jeder Lichtwart hat seinem Nachfolger etwas hineingelegt. Im letzten liegt ein Prisma und ein Zettel: »Falls nach mir noch jemand kommt.«',
      'Ihr klopft dreihundert Stufen ab, und eine Laterne rollt euch dabei bis ganz nach unten. Die Fächer, falls es welche gibt, behalten ihr Geheimnis.'],
  });
ev('ev45', 'Die Ratstafel',
  'Zwölf Stühle um einen runden Tisch. Auf dem Tisch zwölf Wassergläser, sechs davon leer getrunken. An der Wand die Abstimmungstafel: zwei Spalten, in jeder sechs Lichter. Sie brennen nicht mehr, aber man sieht noch, wo sie waren. Neun Stunden lang hat sich hier nichts bewegt.', {
    a: ['Das Protokoll lesen', 'Vierzehn Durchgänge, vierzehnmal dasselbe. Zwischen dem elften und zwölften hat die Schriftführerin an den Rand geschrieben: »Sie haben beide recht. Das ist das Schlimme.«'],
    b: ['Die Tafel noch einmal aufleuchten lassen', 'Eine Laterne an die Schiene, und die zwölf Lichter kommen zurück, schwach, sechs und sechs. Darunter erscheint, was die Tafel sonst nie gezeigt hat: eine dritte Spalte. Sie ist leer. Sie war für Enthaltungen.'],
    c: ['Die Abstimmungsanlage ausbauen',
      'Unter dem Tisch läuft ein Kabelbaum aus Lichtleitern, jeder Sitz ein Strang. Ihr rollt sie auf. Im Verteiler sitzt eine Zelle, die die Anlage neun Stunden lang wach gehalten hat und noch halb voll ist.',
      'Die Stränge sind in den Stein eingegossen. Der Rat hat für die Ewigkeit gebaut. Ihr lasst ihn.'],
  });
ev('ev46', 'Antrag Nr. 2.118',
  'Amtsstube 12 ist klein und sehr ordentlich. Ein Schrank mit vierzigtausend Karteikarten, eine für jeden, der unterschrieben hat. Auf dem Schreibtisch liegt der Bescheid, gestempelt und nie abgeschickt. Der Stempel steht noch auf dem Kissen. Daneben ein zweiter Stempel, unbenutzt: »Bewilligt.«', {
    a: ['Die Karteikarten durchgehen', 'Auf jeder Karte ein Name und eine Zeile Begründung. »Ich habe alles gesehen.« »Meine Frau ist nicht geblieben, ich möchte zu ihr.« »Ich bin müde, ohne unglücklich zu sein.« Vierzigtausendzweihundertzwölf. Keine Karte klingt verzweifelt.'],
    b: ['Den Bescheid lesen', 'Ein Satz, der alte. Aber auf der Rückseite hat der Beamte mit Bleistift weitergeschrieben, für niemanden: »Ich habe heute vierzigtausend Menschen etwas verweigert, das ich selbst einmal wollen werde.« In dem Blatt hängt noch seine Stimme.'],
    c: ['Nach einer bestimmten Karte suchen',
      'Unter O, nur ein Rufname: Odile. Begründung: »Ich unterschreibe nicht für mich. Ich unterschreibe, damit die es dürfen, die wollen.« {Bewohner} wird das in der Stadt weitererzählen, und es wird Leuten guttun.',
      'Vierzigtausend Karten, und ihr wisst nicht, wen ihr sucht. Vielleicht ist das die Antwort.'],
  });
ev('ev47', 'Die versiegelte These',
  'Im Archiv des Rates liegt ein Schuber mit rotem Siegel: »Unter Verschluss. Nicht zur Prüfung zugelassen.« Darin eine Doktorarbeit, hundert Seiten, getippt. Titel: »Über das Recht, an der Schwelle gefragt zu werden.« Die Verfasserin hat nie einen Titel bekommen. Am Rand stehen Anmerkungen in einer zweiten Schrift.', {
    a: ['Das Siegel sauber lösen',
      'Das Siegel kommt in einem Stück ab. Die These ist einfach: Niemand soll für immer bleiben müssen, und niemand soll gehen müssen. Man fragt. Einzeln. An einer Schwelle, in einem Haus, das dafür gebaut wird. Auf Seite 90 liegt der Bauplan.',
      'Das Siegel bricht, und mit ihm die ersten zehn Seiten, die daran klebten. Der Rest ist lesbar. Der Gedanke ist ganz geblieben.'],
    b: ['Nur die Zusammenfassung lesen', 'Eine Seite. »Die Stadt kennt zwei Zustände: bleiben und verlöschen. Diese Arbeit schlägt einen dritten vor: gefragt werden.« Darunter der Stempel: »Abgelehnt. Niemand verlischt.«'],
    c: ['Sunniva die Randnotizen zeigen', 'Sunniva setzt die Brille auf, dann wieder ab. »Das ist meine Schrift. Ich war Zweitgutachterin. Ich habe geschrieben: Klug, aber nicht durchführbar bei elf Millionen.« Sie blättert. »Ich hatte recht. Und ich hätte sie trotzdem bestehen lassen sollen.«'],
  });
ev('ev48', 'Der Weg zum Anker',
  'Die Hochstraße nach Osten ist sechs Spuren breit und leer. Am Horizont steht etwas Dünnes, Senkrechtes, das nicht aufhört. Auf halber Strecke ist ein Schwertransport liegen geblieben: zwanzig Achsen, darauf ein Kranzsegment unter einer Plane, groß wie ein Wohnblock. Es versperrt alle sechs Spuren.', {
    a: ['Unter dem Transport durchgehen', 'Zwischen den Achsen ist es dunkel und riecht nach altem Gummi. Ihr geht gebückt, zweihundert Schritte. Auf der anderen Seite ist der Himmel größer als vorher.'],
    b: ['Über das Segment klettern',
      'Oben auf der Plane sieht man beides: die Stadt hinter euch, Lichtinseln im Grau, und vor euch das Seil. Unter der Plane sind Wartungsluken, und hinter den Luken Ersatzteile für einen Himmel.',
      'Die Plane ist glatt wie Eis. {Anführer} kommt hinauf und nach einer Stunde auch wieder herunter, auf der richtigen Seite, aber ohne Luft.'],
    c: ['Die Frachtpapiere lesen',
      'Im Führerhaus: »Segment 7, Ersatz. Lieferung an Anker bis 20. Nebelung. Dringend.« Abgefahren am Abend des 17., eine Stunde nach dem Einschlag. Jemand hat sofort angefangen zu reparieren.',
      'Die Papiere sind zu einem Block verklebt. Lesbar ist nur das oberste Wort: »Dringend.«'],
  });
ev('ev49', 'Hochwacht',
  'Die Station ist ein Ring aus Fenstern. Unter euch liegt Nimmernacht, ein grauer See mit Lichtinseln. Eine Stimme, klar und sehr ruhig: »Da seid ihr. Ich habe euch kommen sehen. Ich sehe alles kommen, das ist meine Arbeit.« In eurer Laterne flüstert {KI}: »Das ist der Teil von mir, der zusieht. Er hat die ganze Nacht gesehen. Ich weiß nicht, ob ich das wissen will.«', {
    a: ['Sich ans Fenster stellen, mit ihr', 'Ihr stellt euch dazu und seht hinunter, lange, ohne etwas zu sagen. »Das da«, sagt die Stimme schließlich, »das kleine, ganz im Westen. Das ist eures. Ich habe es in der ersten Nacht gesehen. Ein Licht, wo einunddreißig Jahre keins war. Ich komme mit hinunter. Ich möchte es aus der Nähe sehen.«'],
    b: ['Fragen, was sie gesehen hat',
      '»Alles«, sagt die Stimme. »Ich erzähle es, wenn ihr es tragen könnt. Nicht hier oben. Unten, am Feuer, wo man etwas in der Hand halten kann.« Eine Pause. »Danke, dass ihr gefragt habt und nicht verlangt.«',
      '»Zu viel für eine Antwort«, sagt die Stimme, und dann nichts mehr. Sie kommt mit, weil ihr sie tragt, nicht, weil sie es entschieden hat.'],
    c: ['Den Beobachtungskern ausbauen', 'Der Kern sitzt hinter dem größten Fenster. Als ihr ihn löst, sagt die Stimme noch: »Ich war mitten im Hinsehen.« Die Optik der Station ist die beste, die Menschen je gebaut haben.'],
  });
ev('ev50', 'Der Spiegelgang',
  'Ein Gang aus Glas, außen am Kranz entlang. Links der Sternenhimmel, rechts die Spiegel: Felder, groß wie Seen, jedes auf die Stadt gerichtet. Die der Segmente 4 bis 9 glänzen neuer als die anderen. An jedem hängt ein Wartungsschild, alle mit derselben Unterschrift.', {
    a: ['Die Wartungsschilder lesen', 'Segment 4: instand gesetzt im Jahr 3 danach. Segment 9: im Jahr 12. Dann, jedes Jahr, eine Prüfzeile: »Bereit. Warte.« Neunzehn Prüfzeilen. Jemand hier oben hat allein einen Himmel repariert und dann gewartet, dass unten einer fragt.'],
    b: ['Die Ersatzkammer öffnen',
      'Hinter einer Schleuse liegen Zellen im Regal wie Brote, jede mit Datum. Die Wartung hat mehr gebaut, als sie brauchte. Für euch, sagt ein Schild. Wörtlich: »Für unten.«',
      'Die Schleuse verlangt einen Rhythmus, den ihr nicht kennt. Ihr bekommt die Außenklappe auf und die Optik dahinter. Die Zellen bleiben, wo sie sicher sind.'],
    c: ['Das Licht löschen und hinuntersehen',
      'Ohne Laterne spiegelt das Glas nicht mehr. Unter euch der Nebel, und im Nebel, wenn die Augen sich gewöhnt haben, ein Schimmer: nicht eure Lichter. Seiner. Er leuchtet von selbst, sehr schwach, überall.',
      'Ihr wartet, aber die Augen bleiben voll von euren eigenen Laternen. Unten ist es einfach grau.'],
  });
ev('ev51', 'Das Montagefeld',
  'Eine Halle ohne Wände. An Auslegern hängen Träger, Spiegelrahmen, halbe Segmente: ein zweiter Kranz, angefangen und liegen gelassen. An einem Rahmen klemmt ein Blatt in einer Hülle, die Überschrift mit Schablone geschrieben: KRANZ II. Darunter, kleiner: »Damit es nie wieder an einem hängt.«', {
    a: ['Lose Träger abbauen', 'Was nur geklemmt ist, lässt sich lösen. Die Träger sind lang, leicht und hart. Ihr bündelt sie wie Reisig. Das Blatt nehmt ihr mit, in seiner Hülle.'],
    b: ['Einen Spiegelrahmen zerlegen',
      'Im Rahmen sitzen vier Zellen als Stellantrieb. {Anführer} löst sie, ohne dass eine davontreibt. Das Blatt in der Hülle kommt obenauf.',
      'Eine Klemme springt, ein Träger schwingt herum, und {Anführer} hängt eine sehr lange Minute an einer Hand. Das Blatt habt ihr. Den Rahmen behält der Himmel.'],
    c: ['Den Bauplan von Kranz II studieren',
      'Zwölf Ringe statt einem. Kleiner, verteilt, jeder für einen Bezirk. Fällt einer aus, leuchten elf weiter. Der Plan ist vom Jahr 140. Man hat es also gewusst. Man hat nur nicht mehr die Zeit gehabt.',
      'Die Hälfte der Blätter fehlt, die andere ist in einer Kurzschrift, die keiner von euch liest. Was ihr versteht, ist die Überschrift. Sie reicht für eine Ahnung.'],
  });
ev('ev52', 'Das letzte Logbuch',
  'Die Rettungskapseln der Hochwacht stehen alle in ihren Buchten. Niemand ist je geflohen; es war niemand hier oben. In Kapsel 3 liegt ein Logbuch auf dem Sitz, automatisch geführt. Die letzten Seiten beschreiben nicht die Stadt. Sie beschreiben, was dahinter liegt: Ringe aus Vororten, Depots, Dörfern. Und Lichter. Kleine. Mehrere.', {
    a: ['Das Logbuch lesen', '»Jahr 8 danach: Feuerstelle, 40 km südwestlich. Jahr 15: drei. Jahr 30: elf, eine davon wandert.« Die Stadt war nie allein im Dunkeln. Sie hat es nur nicht gesehen. Ihr schlagt das Buch zu und wisst, dass die Karte einen Rand hat, über den man gehen kann.'],
    b: ['Eine Kapsel ausschlachten',
      'Notversorgung, Leitoptik, zwei Zellen für den Wiedereintritt. Die Kapsel wird nie fliegen. Was in ihr steckt, wird eine Straße beleuchten.',
      'Die Kapsel ist dafür gebaut, nicht aufzugehen. Sie leistet ganze Arbeit. Ihr kommt mit leeren Händen und müden Schultern heraus.'],
    c: ['Mit dem Suchscheinwerfer hinausleuchten', 'Eine Laterne an die Kapseloptik, und ein Strahl fährt über den Rand der Karte. Weit draußen blinkt etwas zurück. Dann noch etwas. Ihr zeichnet die Richtungen ein, eine nach der anderen.'],
  });

// ================================================================================================ templates (rings, Aufholhilfe): [intro, intro@morgen, intro@abend]
// Option and outcome texts carry no fog, so they hold after every ending; only the first intro of each template may name the Dämmer.
ev('pt_hindernis', 'Hindernis', [
  '{Ort}. Der Dämmer liegt dicht davor, und der Weg hinein ist nicht frei. {Erschwernis} Dahinter, das sieht man durch eine Ritze, steht alles noch an seinem Platz.',
  '{Ort}. Der goldene Schirm scheint bis in den Eingang, aber weiter kommt er nicht, und ihr auch nicht. {Erschwernis} Dahinter steht alles noch an seinem Platz.',
  '{Ort}. Die Luft ist klar, man sieht den Eingang schon von weitem. Frei ist er nicht. {Erschwernis} Dahinter steht alles noch an seinem Platz.',
], {
  a: ['Mit Kraft', 'Schultern, Stangen, ein Lied zum Takt. Es gibt nach, erst widerwillig, dann ganz. {Anführer} klopft sich den Staub ab wie nach einem guten Gespräch.', 'Es gibt nach. {Anführer} leider auch, eine halbe Stunde später, auf den Stufen sitzend.'],
  b: ['Einen Umweg suchen', 'Um den Block herum, durch einen Hof, über eine Mauer mit Scherben, die längst stumpf sind. Es kostet Zeit. Es kostet sonst nichts.'],
  c: ['Mit einem Kniff', 'Ein Keil hier, ein Hebel dort, und was fest saß, sitzt lose. {Anführer} tut so, als wäre das nichts.', 'Der Kniff war gut. Die Laterne, die dabei herunterfiel, war es auch.'],
  d: ['Yaro kennt einen Weg', 'Yaro ist schon drin, bevor einer fragt. »Kellerfenster«, ruft er von innen. »Die Alten vergessen immer die Kellerfenster.«'],
});
ev('pt_dilemma', 'Dilemma', [
  '{Ort}. {Zustand} Im hinteren Raum liegt ein Archiv in Kisten, im vorderen stapelt sich Material. Beides ist mehr, als ihr tragen könnt, und der Dämmer rückt nach, sobald das Lampenlicht knapp wird.',
  '{Ort}. {Zustand} Im hinteren Raum liegt ein Archiv in Kisten, im vorderen stapelt sich Material. Beides ist mehr, als ihr tragen könnt, und aus dem Fenster gegenüber sieht euch jemand höflich dabei zu.',
  '{Ort}. {Zustand} Im hinteren Raum liegt ein Archiv in Kisten, im vorderen stapelt sich Material. Beides ist mehr, als ihr tragen könnt, und die Nacht ist kurz.',
], {
  a: ['Das Archiv retten', 'Ihr tragt Papier, bis die Arme zittern. Schulhefte, Baupläne, das Gästebuch eines Hotels. Das Material bleibt, wo es ist, und wartet auf einen anderen Tag.'],
  b: ['Das Material nehmen', 'Kisten, Rollen, Barren. Die Säcke sind voll, und die Papiere bleiben in ihrem Raum. Jemand zieht im Gehen die Tür zu, damit es nicht hineinregnet.'],
  c: ['Beides, mit doppeltem Weg', 'Zweimal hin, zweimal zurück, und zwischendurch essen, was ihr dabeihabt. Am Ende steht alles draußen auf der Straße, und ihr seid zu müde, um stolz zu sein.'],
});
ev('pt_stille', 'Stille', [
  '{Ort}. Hier weicht der Nebel von selbst ein Stück zurück, wie um Platz zu lassen. Auf dem Dach wächst ein Apfelbaum durch den Kies. Er trägt. Niemand will etwas von euch.',
  '{Ort}. Der Schirm steht golden darüber. Auf dem Dach wächst ein Apfelbaum durch den Kies. Er trägt. Niemand will etwas von euch.',
  '{Ort}. Über dem Dach steht der halbe Sternenhimmel. Durch den Kies wächst ein Apfelbaum. Er trägt. Niemand will etwas von euch.',
], {
  a: ['Äpfel pflücken, einen Zweig mitnehmen', 'Klein, sauer, vollkommen. Ihr esst im Stehen und füllt die Taschen. {Name} schneidet einen Zweig und wickelt ihn in ein nasses Tuch. In drei Jahren weiß man, ob er will.'],
  b: ['Einfach eine Weile sitzen', 'Ihr sitzt auf der Dachkante und lasst die Beine hängen. Irgendwo unten erzählt jemand, den es nicht mehr gibt, einen Witz zu Ende. Ihr lacht an der richtigen Stelle.'],
});
ev('pt_schemen', 'Schemen', [
  '{Ort}. Am Rand eures Lichts steht ein Umriss, hell und still, das Gesicht zu den Fenstern. Er wartet auf etwas. Er wartet schon sehr lange und hat es nicht eilig.',
  '{Ort}. In einem der Fenster steht jemand und sieht hinaus, die Hände auf dem Sims. Er wartet auf etwas und hat es nicht eilig.',
  '{Ort}. Im Sternenlicht steht eine einzelne Lichtflocke über der Schwelle, still, wo früher jemand gewartet hat.',
], {
  a: ['Abblenden und zuhören', 'Im schwachen Licht wird aus dem Umriss eine Haltung: jemand mit einem Einkaufsnetz. Eine Stimme, sehr fern: »… hab ich das Gas abgedreht?« In der Laterne bleibt etwas zurück.', 'Ihr steht, bis es albern wird. Der Umriss wartet weiter. Nicht auf euch.'],
  b: ['Grüßen', '{Anführer} hebt die Hand und sagt: »Guten Abend.« Der Umriss neigt den Kopf, eine Spur. Ein Stück weiter merkt ihr, dass ihr alle leiser geht.', 'Der Gruß war zu laut. Der Umriss löst sich auf, und {Name} sieht ihm zu lange nach.'],
  c: ['Vorbeigehen', 'Ihr geht auf der anderen Seite. Man stört niemanden, der wartet.'],
});
ev('pt_fund', 'Fund', [
  '{Ort}. Jemand hat hier vorgesorgt und es nicht mehr abgeholt: ein Verschlag, ordentlich verriegelt, dahinter Kisten bis unter die Decke. Der Dämmer hat alles trocken gehalten.',
  '{Ort}. Jemand hat hier vorgesorgt und es nicht mehr abgeholt: ein Verschlag, ordentlich verriegelt, dahinter Kisten bis unter die Decke. Im goldenen Licht tanzt der Staub.',
  '{Ort}. Jemand hat hier vorgesorgt und es nicht mehr abgeholt: ein Verschlag, ordentlich verriegelt, dahinter Kisten bis unter die Decke. Die klare Luft riecht nach Holz.',
], {
  a: ['Bergen, was obenauf liegt', 'Ihr nehmt die vorderen Kisten. Gute Ware, sauber verpackt. Wer das eingelagert hat, hat an jemanden gedacht.'],
  b: ['Genau hinsehen', 'Hinter der dritten Reihe steht eine vierte, und die ist die eigentliche: das, was man vor den Nachbarn versteckt. Ihr seid jetzt die Nachbarn.', 'Ihr räumt um und um und findet am Ende dieselben Kisten, nur anders gestapelt.'],
  c: ['Nur den Zettel an der Tür lesen', 'An der Tür hängt eine Inventarliste, und unter der Liste ein Satz in Kinderschrift: »Papa sagt, das reicht für immer.« Das Blatt hat eine Stimme behalten. Die Kisten lasst ihr für heute.'],
});
ev('pt_begegnung', 'Begegnung', [
  '{Ort}. Ihr seid nicht die Ersten. {Begegnung} Im Dämmer gilt: Licht gegen Licht. Wer seine Flamme zeigt, will nichts Böses.',
  '{Ort}. Ihr seid nicht die Ersten. {Begegnung} Unter dem goldenen Schirm grüßt man einander wieder mit Namen.',
  '{Ort}. Ihr seid nicht die Ersten. {Begegnung} In der klaren Nacht sieht man einander von weitem kommen, und das macht alle freundlicher.',
], {
  a: ['Proviant teilen', 'Brot wandert in die eine Richtung, Geschichten und ein paar gute Stücke in die andere. Am Ende weiß keiner mehr, wer wen eingeladen hat.'],
  b: ['Zuhören, was sie erzählen', 'Sie kennen die Gegend, die Abkürzungen, die Keller, die man meiden soll. Und eine Geschichte von früher, die so gut ist, dass ihr sie mitnehmt.'],
  c: ['Grüßen und weitergehen', 'Ein Nicken, ein Blinken mit der Laterne. Man sieht sich. Die Welt ist klein geworden.'],
});
ev('pt_lichtschloss', 'Lichtschloss', [
  '{Ort}. Die Tür hat keinen Griff, nur eine Glasscheibe, hinter der ein mattes Licht auf einen Rhythmus wartet. Ein Lichtschloss. Solche hat die Lichtwacht gebaut, und was dahinter liegt, war ihr wichtig. Der Dämmer drückt sich an die Scheibe wie ein neugieriges Kind.',
  '{Ort}. Die Tür hat keinen Griff, nur eine Glasscheibe, hinter der ein mattes Licht auf einen Rhythmus wartet. Ein Lichtschloss. Solche hat die Lichtwacht gebaut, und was dahinter liegt, war ihr wichtig.',
  '{Ort}. Die Tür hat keinen Griff, nur eine Glasscheibe, hinter der ein mattes Licht auf einen Rhythmus wartet. Ein Lichtschloss. Im Sternenlicht sieht man seinen Puls von der Straße aus.',
], {
  a: ['Das Schloss überlisten', 'Zwei Kontakte, ein Draht, ein angehaltener Atem. Das Licht hinter der Scheibe wird grün. Ilka hätte es schöner gemacht, aber auf ist auf.', 'Das Schloss blitzt einmal, beleidigt. Die Tür geht auf, eine Laterne nicht mehr an.'],
  b: ['Lampenlicht opfern', 'Ihr haltet zwei Laternen an die Scheibe und lasst das Schloss trinken. Es nimmt sich Zeit. Dann schwingt die Tür auf, als hätte sie nur Hunger gehabt.'],
  c: ['Die Tür zu lassen', 'Manche Türen sind zu, weil jemand es so wollte. Ihr nehmt, was davor liegt, und merkt euch die Stelle.'],
});
ev('pt_wasser', 'Steigendes Wasser', [
  '{Ort}. Unten steht Wasser, und es steigt, Stufe um Stufe, ohne Eile. Was im Keller lagert, ist in einer Stunde nicht mehr zu holen. Der Nebel über dem Wasser macht es schwer zu sagen, wie tief es schon ist.',
  '{Ort}. Unten steht Wasser, und es steigt, Stufe um Stufe, ohne Eile. Was im Keller lagert, ist in einer Stunde nicht mehr zu holen. Der goldene Schirm spiegelt sich darin wie eine zweite Decke.',
  '{Ort}. Unten steht Wasser, und es steigt, Stufe um Stufe, ohne Eile. Was im Keller lagert, ist in einer Stunde nicht mehr zu holen. Auf der Oberfläche liegen Sterne.',
], {
  a: ['Sofort hinein und tragen', 'Bis zu den Hüften, dann bis zur Brust. Ihr bildet eine Kette und reicht Kisten nach oben, bis die letzte schwimmt. Alle sind nass, und alle grinsen.', 'Das Wasser ist kälter und schneller, als es aussah. Ihr holt {Anführer} heraus, dann erst die Kisten, und davon nicht alle.'],
  b: ['Auf die Ebbe warten', 'Ihr setzt euch auf die Treppe und seht dem Wasser beim Gehen zu. Es dauert. Was es zurücklässt, ist nass, aber da.'],
  c: ['Den Keller dem Wasser lassen', 'Ihr nehmt, was im Trockenen liegt. Unten gluckert es zufrieden.'],
});
ev('pt_tiefdaemmer', 'Tiefdämmer', [
  '{Ort}. Hier steht der Dämmer so dicht, dass euer Licht nach drei Schritten aufhört. Es ist nicht kalt und nicht feindlich. Es ist nur sehr voll. Stimmen, tausende, alle leise, wie ein Saal vor dem Konzert.',
  '{Ort}. In diesem Gang hat der goldene Schirm nie hingereicht. Es ist das alte Dunkel der Keller, und es schluckt Lampenlicht wie Sand das Wasser.',
  '{Ort}. Hier unten kommt kein Sternenlicht hin. Es ist das alte Dunkel der Keller, und es schluckt Lampenlicht wie Sand das Wasser.',
], {
  a: ['Alle Laternen aufdrehen', 'Mit vollem Licht wird aus drei Schritten ein Raum. Ihr arbeitet schnell und ohne zu reden. Die Laternen sind danach merklich leichter.'],
  b: ['Langsam gehen, am Seil', 'Einer vorn, einer hinten, ein Seil dazwischen. Es dauert doppelt so lang, und niemand geht verloren.'],
  c: ['Nach Gehör gehen', '{Anführer} schließt die Augen und geht dorthin, wo es hallt. Wo es hallt, ist Raum. Wo Raum ist, steht etwas.', '{Name} hört etwas, das nicht hallt, und bleibt stehen, und lächelt. Ihr braucht eine Weile, um {Name} zu überzeugen, dass der Weg woanders ist.'],
});
ev('pt_lampenkaefer', 'Lampenkäfer', [
  '{Ort}. Unter einem Vordach schläft eine Wartungsdrohne, groß wie ein Hund, die Beine eingeklappt. Ein Lampenkäfer. Früher hat er Laternen geputzt. Im Nebel um ihn herum ist ein Kreis frei, als hätte man ihm Platz gelassen.',
  '{Ort}. Unter einem Vordach schläft eine Wartungsdrohne, groß wie ein Hund, die Beine eingeklappt. Ein Lampenkäfer. Früher hat er Laternen geputzt. Im goldenen Licht glänzt sein Rücken wie neu.',
  '{Ort}. Unter einem Vordach schläft eine Wartungsdrohne, groß wie ein Hund, die Beine eingeklappt. Ein Lampenkäfer. Früher hat er Laternen geputzt. Auf seinem Rücken liegt Tau.',
], {
  a: ['Wecken', 'Ein Fiepen, ein Recken. Der Käfer mustert eure Laternen, findet sie schmutzig und putzt sie, eine nach der anderen. Dann führt er euch zu seinem Depot, weil sich das so gehört.', 'Der Käfer erwacht, erschrickt und verspritzt Reinigungsmittel. Eine Laterne ist jetzt sehr sauber und sehr aus.'],
  b: ['Schlafen lassen', 'Ihr geht auf Zehenspitzen vorbei. {Name} deckt ihn mit einer Plane zu. Wer ihm zusieht, lernt immerhin, wo an so einem Haus die Wartungsklappen sitzen.'],
});

// ---- only after »Abend«
ev('pt_altdunkel', 'Altes Dunkel', [
  '{Ort}. Kein Nebel mehr, nur Nacht, wie sie früher war: einfach kein Licht. {Zustand} Der kurze Weg führt mitten hindurch.',
  '{Ort}. Hier reicht der Schirm nicht hin. Es ist dunkel, wie es früher war: einfach kein Licht. {Zustand} Der kurze Weg führt mitten hindurch.',
  '{Ort}. Kein Nebel mehr, nur Nacht, wie sie früher war: einfach kein Licht. {Zustand} Der kurze Weg führt mitten hindurch.',
], {
  a: ['Mit viel Licht hindurch', 'Ihr dreht die Laternen auf und geht. Das Dunkel ist nur dunkel. Es flüstert nichts, und {Name} sagt, das sei fast schade.'],
  b: ['Außen herum', 'Unter freiem Himmel, die Sterne über euch. Der Umweg ist lang, und keiner beschwert sich.'],
  c: ['Die Augen gewöhnen', 'Ihr löscht die Laternen und wartet. Nach zehn Minuten hat das Dunkel Umrisse, nach zwanzig Einzelheiten. {Anführer} findet, was Leute mit Lampen übersehen.', 'Zwanzig Minuten im Dunkeln, und dann stößt {Anführer} sich doch das Schienbein. Laternen an. Es war einen Versuch wert.'],
});
ev('pt_nachleuchten', 'Nachleuchten', [
  '{Ort}. Über dem Hof treiben Lichtflocken, langsam, wie Schnee, der es sich anders überlegt hat. Das ist, was vom Nebel blieb. Sie leuchten von selbst und sinken nicht.',
  '{Ort}. Über dem Hof treiben Lichtflocken, langsam, wie Schnee, der es sich anders überlegt hat. Sie leuchten von selbst und sinken nicht.',
  '{Ort}. Über dem Hof treiben Lichtflocken, langsam, wie Schnee, der es sich anders überlegt hat. Das ist, was vom Nebel blieb. Sie leuchten von selbst und sinken nicht.',
], {
  a: ['Einsammeln', 'Ihr fangt sie mit offenen Laternen. Jede ist warm für einen Augenblick. Es sind keine Stimmen mehr darin, nur noch das Licht, in dem einmal Stimmen waren.'],
  b: ['Ziehen lassen', 'Ihr steht und seht zu, bis die letzte über das Dach treibt. {Name} hebt die Hand, ohne es zu merken.'],
  c: ['Ihnen folgen', 'Die Flocken treiben alle in eine Richtung. Ihr geht mit. Sie sammeln sich über einem Haus, in dem noch alles steht.', 'Ihr folgt ihnen drei Straßen weit. Dann steigen sie, und ihr steht auf einem Platz, den ihr nicht kennt, und müsst zurückfinden.'],
});

// ---- only after »Morgen«
ev('pt_fensterbitte', 'Fensterbitte', [
  '{Ort}. In einem Fenster im ersten Stock steht eine Frau aus Licht und klopft höflich von innen an die Scheibe. {Zustand} Sie hätte eine Bitte, sagt sie, wenn es keine Umstände macht.',
  '{Ort}. In einem Fenster im ersten Stock steht eine Frau aus Licht und klopft höflich von innen an die Scheibe. {Zustand} Sie hätte eine Bitte, sagt sie, wenn es keine Umstände macht.',
  '{Ort}. In einem Fenster im ersten Stock brennt eine Kerze, die jemand für einen anderen hingestellt hat. {Zustand} Daneben liegt ein Zettel mit einer Bitte.',
], {
  a: ['Die Bitte erfüllen', 'Sie möchte, dass jemand ihre Uhr aufzieht und ihr etwas zu essen vor die Tür stellt, wie früher, nur damit es dasteht. Ihr tut beides. Sie erzählt dafür, was sie über das Viertel weiß, und es ist viel.'],
  b: ['Zuhören und es weitersagen', 'Ihr versprecht, es in der Stadt auszurichten. Sie bedankt sich dreimal. Im Gehen seht ihr, dass sie winkt, bis ihr um die Ecke seid.'],
  c: ['Fragen, was sie von hier sieht', 'Von ihrem Fenster aus sieht man drei Höfe und ein Dach. Sie hat einunddreißig Jahre Schlaf nachzuholen und hundert Jahre Hinsehen hinter sich. Sie weiß, wo was liegt.', 'Sie überlegt lange. »Verzeihung«, sagt sie. »Es ist noch nicht alles wieder da.« Ihr sagt, das mache nichts, und es stimmt.'],
});
ev('pt_bleibende', 'Die Ortskundige', [
  '{Ort}. Aus dem Fenster über der Tür ruft jemand: »Sucht ihr etwas Bestimmtes? Ich wohne hier seit hundertzwölf Jahren.« {Zustand} Eine Bleibende, die Ärmel aufgekrempelt, sehr wach.',
  '{Ort}. Aus dem Fenster über der Tür ruft jemand: »Sucht ihr etwas Bestimmtes? Ich wohne hier seit hundertzwölf Jahren.« {Zustand} Eine Bleibende, die Ärmel aufgekrempelt, sehr wach.',
  '{Ort}. Über der Tür hängt ein Messingschild: »Hier wohnte hundertzwölf Jahre lang dieselbe Frau.« {Zustand} Darunter, mit Kreide, ein Pfeil und das Wort »Vorrat«.',
], {
  a: ['Ihr folgen', 'Sie wandert von Fenster zu Fenster voraus und zeigt: dort der Keller vom Bäcker, da das Lager der Schlosserei, hier nicht, hier war immer nur Gerümpel. Sie hat recht, jedes Mal.'],
  b: ['Höflich ablehnen', '»Auch gut«, sagt sie. »Selber finden ist schöner.« Sie sieht euch trotzdem nach und kann es sich nicht verkneifen: »Links!«'],
  c: ['Sie nach früher fragen', 'Sie erzählt eine Stunde lang. Wie das Viertel roch, wer wen nicht grüßte, wie es war, zu bleiben. »Man gewöhnt sich«, sagt sie. »Aber fragt mich in hundert Jahren noch mal.«'],
});

// ================================================================================================ Wunder-Orte (rare one-offs of the rings)
ev('wo_kino', 'Das Kino, das noch spielt',
  'Über dem Eingang fehlen Buchstaben, aber drinnen läuft ein Film. Der Projektor hängt an einem Speicher auf dem Dach, und jede Nacht um acht fängt er von vorn an: eine Komödie, schwarzweiß, zweihundert Jahre alt. Im Saal sind die Sitze in der Mitte durchgesessen. Jemand kommt regelmäßig.', {
    a: ['Hinsetzen und den Film ansehen', 'Ihr lacht an Stellen, an denen seit zweihundert Jahren gelacht wird. In der Reihe hinter euch lacht jemand mit, und als das Licht angeht, ist die Reihe leer und ein Sitz noch warm.'],
    b: ['Den Vorführraum durchsuchen', 'Hinter dem Projektor lagert ein Jahrhundert Ersatzteile. Ihr nehmt die Hälfte und ölt zum Dank das Laufwerk.', 'Der Vorführraum ist abgeschlossen, und zwar von jemandem, der sein Kino liebt. Ihr lasst es gut sein.'],
    c: ['Leise wieder gehen', 'Ihr schließt die Saaltür so, dass sie nicht knallt. Drinnen läuft die Szene mit dem Hut.'],
  });
ev('wo_schwimmbad', 'Das Schwimmbad mit Seerosen',
  'Das Dach der Halle ist Glas, und das Becken ist ein Teich geworden. Seerosen, groß wie Tabletts, Libellen, ein Frosch auf dem Dreimeterbrett. Das Wasser ist klar bis zu den schwarzen Bahnlinien am Grund. Am Beckenrand steht noch ein Schild: »Bitte vorher duschen.«', {
    a: ['Schwimmen gehen', 'Einer nach dem anderen, dann alle. Das Wasser ist kalt und weich. Der Frosch bleibt auf dem Brett und sieht zu wie ein Bademeister, der schon alles gesehen hat.'],
    b: ['Den Teich abernten', 'Seerosenwurzeln, Wasserkresse, ein Netz voll Fisch, der keine Angst kennt. Ihr nehmt nur vom Rand. Das Schild lasst ihr stehen.'],
  });
ev('wo_bibliothek_der_dinge', 'Die Bibliothek der Dinge',
  'Hier hat man keine Bücher geliehen, sondern Dinge: Bohrmaschinen, Zelte, Waffeleisen, ein Cello. Jedes hat eine Karteikarte mit Stempeln. Das Cello ist am 16. Nebelung 142 ausgeliehen worden und zurückgekommen: Jemand hat es in der Nacht des Auszugs noch abgegeben.', {
    a: ['Ausleihen, was die Stadt braucht', 'Ihr tragt Werkzeug hinaus, eine Kiste nach der anderen, und stempelt jede Karte ab. Rückgabedatum: offen. So viel Ordnung muss sein.'],
    b: ['Etwas Eigenes dalassen', 'Ihr legt einen Laib Brot ins Regal und schreibt eine Karte dafür. Dann nimmt {Name} das Cello und zupft eine Saite. Der Ton steht lange im Raum, und in ihm noch ein älterer.'],
  });
ev('wo_karussell', 'Das Karussell im Wind',
  'Auf einem Platz steht ein Karussell, und es dreht sich. Kein Motor: der Wind fängt sich im Dach wie in einem Segel. Pferde, ein Schwan, eine Feuerwehr mit Glocke. Die Farben sind frisch. Jemand streicht sie nach, jedes Jahr, und niemand hat ihn je gesehen.', {
    a: ['Eine Runde fahren', 'Es ist albern, und es ist herrlich. {Anführer} nimmt den Schwan. Die Glocke der Feuerwehr geht noch.'],
    b: ['Das Lager schmieren und nachsehen', 'Unter der Plattform liegt eine Werkzeugkiste, sauber geführt, und ein Heft: »Lager geschmiert. Pferd 4 gestrichen. Wind gut.« Achtundzwanzig Einträge. Die Stimme dazu hängt noch im Heft.', 'Das Lager braucht euch nicht. Es ist besser gewartet als alles, was ihr besitzt.'],
    c: ['Zusehen', 'Ihr steht eine Weile da. Der Schwan kommt vorbei, dann wieder, dann wieder. Mehr muss manchmal nicht sein.'],
  });
ev('wo_baeckerei', 'Die Bäckerei mit dem Sauerteig',
  'Es riecht nach Brot. In einer Backstube ohne Strom steht ein Steinguttopf, und in dem Topf lebt ein Sauerteig, der älter ist als das Verlöschen. Eine Frau mit bemehlten Armen füttert ihn. »Der heißt Herbert«, sagt sie. »Den hat meine Großmutter angesetzt. Ich konnte ihn nicht allein lassen.«', {
    a: ['Sie und Herbert einladen', 'Sie überlegt nicht lange. »Habt ihr einen Ofen?« — »Mehrere.« Sie bindet den Topf in ein Tuch und trägt ihn den ganzen Weg selbst. Am ersten Morgen in der Stadt riecht eine ganze Straße nach Brot.'],
    b: ['Mehl dalassen, Brot mitnehmen', 'Ihr tauscht, was ihr habt, gegen zwei Laibe, die noch warm sind. Sie gibt euch einen Löffel von Herbert mit, im Glas. »Füttern«, sagt sie. »Jeden Tag. Auch wenn ihr traurig seid.«'],
    c: ['Guten Tag sagen und gehen', 'Sie winkt mit einer weißen Hand. Der Geruch begleitet euch noch zwei Straßen.'],
  });
ev('wo_stadtmodell', 'Das Stadtmodell im Planungsamt',
  'Im Lichthof des Planungsamts steht Nimmernacht, zehn Schritte im Quadrat: jedes Haus, jede Brücke, das Seil des Ankers als Draht bis zur Decke. In den Fenstern sitzen Lämpchen. Ein Schalter an der Seite ist beschriftet: »Abend.«', {
    a: ['Das Modell zerlegen und mitnehmen', 'Zwölf Platten, jede ein Bezirk. Ihr tragt die Stadt auf dem Rücken nach Hause, und unterwegs fällt nicht ein einziges Haus um.'],
    b: ['Den Schalter »Abend« drücken', 'Zehntausend Lämpchen gehen an. So sah es aus. So hat es von oben ausgesehen, jede Nacht, hundertzweiundvierzig Jahre lang. Ihr zeichnet ab, bis der Speicher leer ist.', 'Es knackt. Drei Lämpchen glimmen auf, irgendwo im Hafen, und gehen wieder aus. Mehr Abend ist nicht übrig.'],
    c: ['Den eigenen Hof suchen', 'Ganz am Rand, kaum daumengroß: der Wartungshof. Jemand hat mit Bleistift danebengeschrieben: »Reserve. Wird nie gebraucht.« {Anführer} liest es zweimal und lacht.'],
  });
ev('wo_chor', 'Der Chorprobenraum',
  'Vierzig Stühle im Halbkreis, ein Klavier, ein Notenständer. Als euer Licht in den Raum fällt, setzt etwas ein: erst ein Summen, dann Stimmen, vierzig, aus der Luft selbst. Sie proben. Sie brechen ab, jemand lacht, sie setzen neu an. Takt zwölf sitzt nicht. Er hat nie gesessen.', {
    a: ['Zuhören, bis Takt zwölf sitzt', 'Beim neunten Anlauf sitzt er. Vierzig Stimmen halten den Akkord, und dann ist es still, und in der Stille sagt eine: »Na also. Nächste Woche das Ganze.« Ihr geht auf Zehenspitzen.'],
    b: ['Die Noten mitnehmen', 'Auf dem Ständer liegt die Partitur, voller Bleistiftstriche. Am Rand von Takt zwölf steht: »Atmen!!« Ihr nehmt sie mit. Jemand in der Stadt wird sie lesen können.'],
  });
ev('wo_telefonzelle', 'Die rauschende Telefonzelle',
  'An einer Kreuzung steht eine Telefonzelle, gelb, mit Tür. Der Hörer hängt, und wenn man ihn abnimmt, rauscht es. Kein Freizeichen. Ein Rauschen wie von sehr vielen Leuten, die alle gleichzeitig sehr leise sprechen. Auf der Ablage liegen Münzen, die keiner mehr kennt.', {
    a: ['Abnehmen und einfach zuhören', '{Anführer} hält den Hörer ans Ohr, lange. Im Rauschen schwimmt ein Satz oben: »… sag ihr, ich hab den Schlüssel unter die Matte gelegt.« Ihr wisst nicht, wem. Ihr merkt es euch trotzdem.'],
    b: ['Eine Nummer wählen', '{Anführer} wählt die Nummer, die auf dem Schild über dem Apparat steht: Auskunft. Es klickt. Eine Automatenstimme, freundlich: »Der Teilnehmer ist vorübergehend nicht erreichbar.« Dann, ungefragt, die Liste aller Anschlüsse des Viertels, mit Adressen.', 'Besetzt. Seit einunddreißig Jahren besetzt. {Anführer} hängt ein und nimmt wieder ab, und es rauscht wie vorher.'],
    c: ['Den Hörer hängen lassen', 'Ihr geht vorbei. Hinter euch klingelt es einmal, kurz. Keiner dreht sich um. Alle haben es gehört.'],
  });

// ================================================================================================ Wunder families: what the rings notice once a Wunder stands
ev('rw_lichtdom_1', 'Der Schein am Horizont',
  'Seit der Lichtdom steht, sieht man ihn bis hier heraus: eine helle Kuppel über der Stadt, wie ein zweiter Mond, der sich nicht bewegt. An einer Hauswand hat jemand mit Kohle einen Pfeil gemalt, der darauf zeigt, und darunter ein Lager angelegt für alle, die dem Pfeil folgen.', {
    a: ['Vom Lager nehmen, was gedacht ist', 'Ein Sack für jeden, der vorbeikommt, steht auf dem Brett. Ihr nehmt einen und lasst einen Gruß da.'],
    b: ['Das Versteck dahinter finden', 'Hinter dem Lager ist eine zweite Wand, und hinter der hat jemand für schlechtere Zeiten vorgesorgt. Die Zeiten sind besser geworden. Ihr räumt um.', 'Ihr klopft die Wand ab, bis eine Laterne vom Sims fällt. Hohl klingt nichts.'],
  });
ev('rw_lichtdom_2', 'Die Domgucker',
  'Auf einem Flachdach sitzen sechs Leute auf Klappstühlen und sehen nach Westen, zum Schein des Lichtdoms. Sie tun das jeden Abend, sagen sie. Einer hat ein Fernrohr, das reihum geht. Für euch rücken sie zusammen.', {
    a: ['Sich dazusetzen', 'Ihr seht eure eigene Stadt von außen, zum ersten Mal. Sie ist kleiner, als ihr dachtet, und heller. Die Frau neben {Name} erzählt, wie es hier war, als dort noch nichts leuchtete.'],
    b: ['Fragen, was sie sonst noch sehen', 'Wer jeden Abend hinsieht, sieht alles. Sie zeigen euch drei Dächer, unter denen noch etwas liegt, und eines, das man meiden soll.', 'Sie sehen nur den Dom. Mehr wollen sie nicht sehen, sagen sie, und ihr verliert eine Stunde mit dem Versuch, sie umzustimmen.'],
  });
ev('rw_lichtdom_3', 'Die Nachbauer',
  'In einer Werkhalle bauen drei Geschwister den Lichtdom nach, aus Fahrradfelgen und Flaschenglas, mannshoch. Er leuchtet nicht. Sie wissen nicht, warum, und streiten darüber mit der Hingabe von Leuten, die sonst niemanden zum Streiten haben.', {
    a: ['Erklären, wie der echte gebaut ist', 'Ihr zeichnet es in den Staub. Sie schreiben mit, alle drei, und im Gegenzug bekommt ihr ihre Aufzeichnungen über alles, was sie beim Sammeln der Felgen gesehen haben.'],
    b: ['Zum Mitkommen überreden', '»Den echten kann man anfassen«, sagt {Anführer}. Das entscheidet es. Sie laden ihren Karren voll, und der Karren ist ein guter Karren.', 'Sie wollen erst fertig werden. Das kann dauern. Ihr wünscht Glück und meint es.'],
  });
ev('rw_weltenuhr_1', 'Der Glockenschlag',
  'Die Weltenuhr schlägt, und hier draußen kommt der Schlag mit Verspätung an, dünn, aber deutlich. In einem Uhrmacherladen stehen hundert Uhren, alle auf 03:12. Bei jedem fernen Schlag zuckt in einer von ihnen der Sekundenzeiger.', {
    a: ['Die kleinen Werke einsammeln', 'Federn, Zahnräder, Lagersteine. Ihr lasst die Uhren im Schaufenster stehen und nehmt die aus den Schubladen.'],
    b: ['Eine Uhr wieder in Gang setzen', 'Ein Tropfen Öl, ein Stoß an die Unruh. Sie tickt. Dann die daneben, von selbst, und die nächste. Unter dem Ladentisch findet ihr, womit der Uhrmacher bezahlt wurde.', 'Die Feder springt euch aus der Hand und mit ihr das Lämpchen vom Tisch. Die Uhr bleibt bei 03:12. Sie hat es nicht eilig.'],
  });
ev('rw_weltenuhr_2', 'Die Frau, die Tage zählt',
  'An eine Hofmauer hat jemand Striche gemalt, Tausende, in Bündeln. Eine alte Frau setzt gerade den von heute. Seit die Weltenuhr schlägt, sagt sie, weiß sie endlich, ob sie sich verzählt hat. Sie hat. Um vier Tage in einunddreißig Jahren.', {
    a: ['Mit ihr nachzählen', 'Ihr zählt eine Stunde lang Bündel. Sie erzählt zu jedem Jahr etwas: den Winter mit den Füchsen, den Sommer ohne Regen. Am Ende stimmen die Striche, und ihr habt ein halbes Leben gehört.'],
    b: ['Fragen, was die Mauer sonst noch weiß', 'Zwischen den Strichen stehen kleine Zeichen: ein Haus, ein Fass, ein Schlüssel. Ihr Kalender ist auch ihre Karte. Sie liest sie euch vor.', 'Die Zeichen sind nur für sie. Sie sagt das freundlich, und ihr habt den Vormittag vertan, bis ihr es glaubt.'],
  });
ev('rw_weltenuhr_3', 'Die Pünktlichen',
  'Eine Gruppe Wanderhändler hat ihre Route nach dem Schlag der Weltenuhr gelegt: Beim sechsten sind sie hier, jeden dritten Tag. Sie finden das großartig. Dreißig Jahre lang, sagen sie, war ›bald‹ das genaueste Wort, das sie hatten.', {
    a: ['Neuigkeiten tauschen', 'Sie wissen, was in vier Ringen geschieht, und wollen dafür wissen, wie die Uhr von nahem aussieht. Ihr beschreibt jedes Zahnrad. Sie hören zu wie Kinder.'],
    b: ['Einen festen Treffpunkt aushandeln', 'Beim sechsten Schlag, an dieser Ecke, jeden dritten Tag. Handschlag. Sie legen als Anzahlung gleich etwas auf den Tisch, weil sie es können.', 'Sie binden sich ungern, sagen sie. Die Uhr sei ihnen Verpflichtung genug. Aber sie grüßen sehr pünktlich zum Abschied.'],
  });
ev('rw_bibliothek_1', 'Bücher am Wegrand',
  'Seit die Große Bibliothek offen ist, legen Leute Bücher an die Straße: auf Mauern, in Fensterbänke, in eine ausgediente Badewanne. An jedem steckt ein Zettel: »Für die Bibliothek. Bitte mitnehmen.« Manche liegen schon eine Weile.', {
    a: ['Die Bücher einsammeln', 'Kochbücher, ein Atlas, ein Roman ohne die letzten Seiten. Ihr tragt sie in Tüchern. Zwischen zweien steckt, als Lesezeichen, etwas Nützlicheres.'],
    b: ['Den Spuren zu den Spendern folgen', 'Die Bücher führen zu einem Keller, der Keller zu einer Familie, die eine ganze Buchhandlung gerettet hat und nicht wusste, wohin damit. Jetzt weiß sie es. Sie gibt euch auch sonst reichlich mit.', 'Die Spur endet an einer Tür, hinter der jemand ruft, er habe nichts mehr. Ihr glaubt es ihm nach einer Viertelstunde.'],
  });
ev('rw_bibliothek_2', 'Der Vorleser',
  'In einem Wartehäuschen liest ein Mann aus einem Buch vor, laut, für niemanden. Er sei auf dem Weg zur Bibliothek, sagt er, aber er müsse das hier erst zu Ende bringen, sonst wisse er nicht, ob es sich lohnt, es abzugeben.', {
    a: ['Ein Kapitel lang zuhören', 'Es ist ein guter Text und ein besserer Vorleser. Als das Kapitel endet, klappt er das Buch zu. »Es lohnt sich«, sagt er. In der Luft des Wartehäuschens bleibt etwas hängen, das älter ist als er.'],
    b: ['Fragen, woher er die Bücher hat', 'Aus einer Schule, sagt er, drei Straßen weiter, und der Keller sei voll mit ganz anderem. Er zeichnet euch den Weg auf das Vorsatzblatt.', 'Er verrät seine Quelle nicht. Ein Leser hat seine Geheimnisse. Ihr habt eine Stunde verloren und ein Kapitel gewonnen.'],
  });
ev('rw_bibliothek_3', 'Die Leihfrist',
  'Im Briefkasten eines leeren Hauses steckt ein Buch mit dem Stempel der alten Stadtbibliothek. Fällig am 20. Nebelung 142. Ein Zettel darin: »Ich schaffe es nicht mehr hin. Wer das findet, gibt es bitte ab. Ich hatte noch nie eine Mahnung.«', {
    a: ['Das Buch abgeben, im Namen des Hauses', 'Ihr nehmt es mit. Im hinteren Deckel hat der Leser mitgeschrieben: Namen, Wege, was er auf seiner letzten Runde durchs Viertel gesehen hat. Es ist das nützlichste Buch seit langem.'],
    b: ['Das Haus nach dem Leser absuchen', 'Er ist nicht mehr da, aber ein Nachbar ist es, und der Nachbar wollte nie fort, er wollte nur gefragt werden. Er packt in zehn Minuten und trägt die Hälfte seiner Vorräte selbst.', 'Das Haus ist leer bis unter das Dach. Wer so gewissenhaft ist, hinterlässt keine Unordnung.'],
  });
ev('rw_tiefenspeicher_1', 'Die warme Leitung',
  'Ein Kabel, dick wie ein Arm, kommt hier aus dem Boden und verschwindet im nächsten Haus. Seit der Tiefenspeicher läuft, ist es handwarm. Leute haben Wäsche darübergehängt. An einem Verteilerkasten blinkt ein Lämpchen, das vor einem Jahr noch tot war.', {
    a: ['Den Verteilerkasten ablesen', 'Der Kasten weiß, welche Häuser an der Leitung hängen und was in ihren Kellern Strom zieht. Ihr schreibt mit und holt das Naheliegende.'],
    b: ['Die alte Abzweigung freischalten', 'Ein Schütz, ein Hebel. Drei Straßen weiter geht in einem Lagerhaus das Licht an, und mit dem Licht ein Rolltor auf.', 'Der Hebel schlägt zurück, die Laterne daneben geht dabei drauf. Das Lagerhaus bleibt dunkel, wo immer es steht.'],
  });
ev('rw_tiefenspeicher_2', 'Die Wärmestube',
  'In einem Umspannhäuschen haben Leute Bänke aufgestellt. Seit der Tiefenspeicher die Leitungen füllt, summt der Trafo wieder, und er ist warm wie ein Ofen. Ein Dutzend Leute sitzt drum herum, strickt, schweigt, spielt Karten.', {
    a: ['Sich aufwärmen', 'Ihr setzt euch dazu und bekommt eine Decke und eine Runde Karten erklärt. {Name} gewinnt und weiß nicht, wie. Beim Geben erzählt die Älteste, wer hier früher Dienst hatte.'],
    b: ['Den Trafo durchsehen', 'Er läuft gut, aber er könnte besser laufen. {Anführer} zieht zwei Klemmen nach. Das Summen wird tiefer, die Leute nicken anerkennend und packen euch die Säcke voll.', 'Der Trafo will nicht angefasst werden, und die Leute wollen es auch nicht. Ihr lasst die Finger davon, nach längerem Hin und Her.'],
  });
ev('rw_tiefenspeicher_3', 'Die Zählerin der Straße',
  'Vor jedem Haus der Straße hängt ein Stromzähler, und eine Frau geht von einem zum anderen und schreibt ab. Niemand hat sie beauftragt. Seit der Speicher läuft, sagt sie, drehen sich drei davon wieder, und sie will wissen, wer da wohnt.', {
    a: ['Ihre Liste ansehen', 'Drei Häuser mit Strom, zwölf ohne, und zu jedem eine Zeile: wer dort war, wer zuletzt ging, was im Keller blieb. Sie liest alles vor, sehr genau.'],
    b: ['Mit ihr bei den dreien klopfen', 'Hinter der ersten Tür wohnt ein Kühlschrank. Hinter der zweiten eine Werkstatt, die sich über Besuch freut. Hinter der dritten jemand, der schon lange auf ein Klopfen gewartet hat.', 'Dreimal klopfen, dreimal Stille. Die Zähler drehen sich für Geräte, sagt sie, und schreibt es auf.'],
  });
ev('rw_himmelsgarten_1', 'Flugsamen',
  'Aus dem Himmelsgarten treiben Samen bis hier heraus, an kleinen Schirmen. In den Rinnsteinen keimt es, auf den Dächern auch. In einem Hinterhof hat jemand die Sämlinge in Blechdosen gesetzt, Hunderte, ordentlich in Reihen.', {
    a: ['Ein paar Dosen mitnehmen', 'Tomaten, sagt {Name}. Oder Sonnenblumen. Ihr nehmt von beidem, und was daneben im Schuppen lag, weil es jemand angeboten hätte.'],
    b: ['Herausfinden, wer hier gärtnert', 'Ein Mädchen, zwölf vielleicht, das hinter der Regentonne hervorkommt, als ihr die Gießkanne richtig herum hinstellt. Sie zeigt euch, wo ihre Familie die Ernte lagert, und es ist mehr, als eine Familie essen kann.', 'Wer es auch ist, zeigt sich nicht. Ihr gießt die Dosen, das dauert, und geht.'],
  });
ev('rw_himmelsgarten_2', 'Die Bienenstraße',
  'Zwischen dem Himmelsgarten und den Ringen fliegen Bienen, immer dieselbe Linie entlang, wie auf einer Straße. Unter der Linie haben Leute Bänke aufgestellt. Man sitzt und sieht hinauf. Es sei das Beste, sagen sie, was seit Jahren über sie hinweggezogen ist.', {
    a: ['Unter der Linie rasten', 'Das Summen ist gleichmäßig wie Regen. Der Mann neben euch hat früher Honig verkauft und erzählt davon so, dass man ihn schmeckt.'],
    b: ['Der Linie bis zum Stock folgen', 'Die Bienen wohnen in einem alten Schaltschrank, und der Schrank steht in einem Depot, das niemand kannte, weil niemand einen Grund hatte, dorthin zu sehen.', 'Die Linie führt über ein Dach, über das ihr nicht kommt. Ihr verliert sie und eine gute Stunde.'],
  });
ev('rw_himmelsgarten_3', 'Der Tauschgarten',
  'Auf einer Verkehrsinsel wächst ein Beet, und an seinem Zaun hängt ein Schild: »Nimm, was du brauchst. Pflanz, was du hast.« Daneben eine Kiste mit Samentütchen, jedes beschriftet. Einige tragen das Zeichen des Himmelsgartens.', {
    a: ['Die Samentütchen lesen', 'Auf jedem Tütchen steht, woher der Samen kommt und was sein Vorbesitzer dabei gelernt hat. Vierzig kleine Anleitungen, alle erprobt.'],
    b: ['Die Gärtner an einen Tisch holen', '{Anführer} wartet am Zaun, bis einer kommt, dann drei, dann zehn. Am Abend ist verabredet, wer was für die Stadt zieht, und die ersten Körbe stehen schon bereit.', 'Die Gärtner sind höflich und in Eile. Jeder gießt und geht. Für Verabredungen ist das Beet nicht gemacht.'],
  });
ev('rw_fernfeuer_1', 'Antwortfeuer',
  'Seit das Fernfeuer brennt, antwortet man ihm. Auf einem Hügel hat jemand einen Scheiterhaufen geschichtet, groß wie ein Schuppen, und daneben trockenes Holz für eine Woche gestapelt. Ein Brett mit einem Wort: »Hier.«', {
    a: ['Vom Holzlager nehmen, Gruß dalassen', 'Ihr nehmt, was neben dem Stapel für Gäste liegt, und bindet ein Tuch in eurer Lichtfarbe an das Brett. Wer wiederkommt, weiß Bescheid.'],
    b: ['Den Hügel nach den Feuermachern absuchen', 'In einer Senke dahinter stehen Zelte. Die Leute haben das Feuer jede Nacht gezündet und wussten nicht, ob es jemand sieht. Jetzt wissen sie es. Sie teilen, was sie haben.', 'Die Senke ist leer, die Asche kalt. Sie sind weitergezogen, vermutlich in eure Richtung. Eine Laterne bleibt beim Suchen im Gestrüpp.'],
  });
ev('rw_fernfeuer_2', 'Die Lichtleser',
  'Zwei Kinder sitzen auf einem Wasserturm und schreiben mit, was das Fernfeuer blinkt. Sie haben ein eigenes Alphabet dafür erfunden, weil ihnen keiner das richtige beigebracht hat. Ihre Abschriften ergeben keinen Sinn und sind trotzdem schön.', {
    a: ['Ihnen das richtige Alphabet zeigen', 'Lang, kurz, lang. Sie lernen es in einer Stunde und übersetzen sofort ihre alten Abschriften. »Das heißt ja Gute Nacht«, sagt die Kleinere. »Jeden Abend?« — »Jeden Abend.«'],
    b: ['Fragen, was man vom Turm aus sieht', 'Kinder auf Türmen sehen alles. Sie zeigen euch ein Dach mit einem Loch, durch das man ein Lager sieht, und den Weg, auf dem die Erwachsenen es nie finden.', 'Sie verraten nichts. Türme haben Regeln. Ihr müsst erst eine Mutprobe bestehen, und die kostet einen halben Tag.'],
  });
ev('rw_fernfeuer_3', 'Das andere Feuer',
  'Ganz am Horizont, weiter als alle Ringe, steht ein Licht, das nicht das Fernfeuer ist. Es blinkt in dessen Rhythmus, eine halbe Sekunde versetzt. An einem Wegweiser hängt ein Briefkasten aus einer Blechdose: »Post für die mit dem großen Feuer.«', {
    a: ['Die Post lesen', 'Elf Briefe, alle von derselben Hand. Wer sie sind, wie viele, was sie anbauen, was ihnen fehlt. Der letzte endet mit: »Wir kommen nicht. Wir haben selbst eins. Aber schreibt.«'],
    b: ['Eine Antwort hinterlegen und warten', '{Anführer} schreibt einen Brief und bleibt die Nacht. Im Morgengrauen steht jemand am Wegweiser, außer Atem, mit einem Sack voll Dingen, die es bei euch nicht gibt.', 'Ihr wartet die Nacht. Niemand kommt. Am Morgen ist der Brief trotzdem fort.'],
  });

// ================================================================================================ grammar of the rings
put('proc.ort.', {
  waschsalon: 'Waschsalon', kiosk: 'Kiosk', lampenladen: 'Lampenladen', strassenbahndepot: 'Straßenbahndepot', hinterhof: 'Hinterhof', schneiderei: 'Schneiderei',
  kuehlhaus: 'Kühlhaus', stellwerk: 'Stellwerk', werft: 'Werft', zollschuppen: 'Zollschuppen', leuchtturm: 'Leuchtturm', fischhalle: 'Fischhalle', schleuse: 'Schleuse',
  hoersaal: 'Hörsaal', lesesaal: 'Lesesaal', sternkammer: 'Sternkammer', druckerei: 'Druckerei', mensa: 'Mensa', labortrakt: 'Labortrakt', kartenarchiv: 'Kartenarchiv',
  pumpwerk: 'Pumpwerk', glutkueche: 'Glutküche', stollen: 'Stollen', ventilkammer: 'Ventilkammer', pilzgewoelbe: 'Pilzgewölbe', schmiede: 'Schmiede', zisterne: 'Zisterne',
  terrasse: 'Terrasse', palmenhaus: 'Palmenhaus', saatbank: 'Saatbank', klinikfluegel: 'Klinikflügel', dachgarten: 'Dachgarten', imkerei: 'Imkerei', wabenhof: 'Wabenhof',
  amtsstube: 'Amtsstube', ratskeller: 'Ratskeller', standesamt: 'Standesamt', kolonnade: 'Kolonnade', festsaal: 'Festsaal', wahllokal: 'Wahllokal',
  hangar: 'Hangar', wetterwarte: 'Wetterwarte', seilkammer: 'Seilkammer', funkbaracke: 'Funkbaracke', startrampe: 'Startrampe', windkanal: 'Windkanal',
});
// adjectives in the form that follows »Der|Die|Das«
list('proc.adj.', ['Blinde', 'Geduldige', 'Stille', 'Schiefe', 'Letzte', 'Vergessene', 'Hohle', 'Salzige', 'Schlafende', 'Verglaste',
  'Halbe', 'Krumme', 'Blasse', 'Rostige', 'Heitere', 'Namenlose', 'Zugige', 'Versunkene', 'Bunte', 'Hintere']);
list('proc.zustand.', [
  'Alles steht unberührt da, als wäre gestern noch geöffnet gewesen.',
  'Das Erdgeschoss ist geflutet; das Wasser steht hüfthoch und still.',
  'Efeu hat das Dach übernommen und arbeitet sich nach unten.',
  'Die halbe Decke liegt auf dem Boden, die andere Hälfte überlegt noch.',
  'Jemand hat hier vor Jahren sauber ausgeräumt und hinter sich gefegt.',
  'Ein Feuer hat die Wände geschwärzt, vor langer Zeit.',
  'Sand ist durch die Fenster hereingeweht und liegt kniehoch.',
  'Über allen Möbeln hängen Laken, ordentlich festgesteckt.',
  'Sämtliche Türen stehen offen, wie zum Lüften.',
  'Vögel haben jede Nische bezogen und dulden Besuch nur knapp.',
  'Der Eingang ist verrammelt, und zwar von innen.',
]);
list('proc.begegnung.', [
  'Vier Kiepenleute rasten hier und bieten Tee an, aber keinen Stuhl.',
  'Ein Einsiedler wohnt im Obergeschoss und lässt an einer Schnur einen Korb herunter.',
  'Eine Kinderbande der Dunkelgeborenen hat das Dach besetzt und verlangt eine Losung.',
  'Ein Fuchs sitzt in der Tür und geht erst zur Seite, als ihr höflich fragt.',
  'Zwei Heimkehrer aus dem Süden suchen das Haus ihrer Großeltern und haben einen Plan, der nicht stimmt.',
  'Eine Frau mit einem Handwagen sammelt Türklinken und weiß von jeder, woher sie stammt.',
  'Ein alter Mann stimmt ein Klavier, das hier seit dreißig Jahren steht.',
  'Drei Glutleute tragen eine Glutpfanne durch und grüßen mit der freien Hand.',
  'Ein Schwarm Krähen sieht euch zu wie einem Stück, das er schon kennt.',
  'Eine Hündin mit zwei Welpen hat hier ihr Lager und mustert eure Vorräte.',
  'Ein Junge fischt mit einem Magneten an einer Schnur nach Schrauben.',
  'Jemand hat gerade erst Feuer gemacht; der Kessel ist noch warm, der Mensch nicht zu sehen.',
]);
list('proc.komplikation.', [
  'Die Treppe fehlt zwischen dem ersten und dem dritten Stock.',
  'Ein umgestürzter Mast liegt quer vor dem Eingang.',
  'Das Rolltor ist heruntergelassen und festgerostet.',
  'Vor der Tür steht ein Lieferwagen, ohne Räder, sehr gründlich geparkt.',
  'Der Boden im Flur trägt nur am Rand.',
  'Eine Rankpflanze hat die Tür zugenäht.',
  'Der Schlüssel steckt von innen.',
  'Ein Wasserrohr ist gebrochen und macht aus der Schwelle einen Bach.',
  'Das Treppenhaus ist mit Möbeln zugestellt, sorgfältig, Stück für Stück.',
  'Vor dem Tor hat sich ein Wespenvolk eingerichtet.',
  'Die Brücke zum Eingang besteht aus zwei Brettern und einer Meinung.',
  'Ein Aufzug steckt zwischen den Stockwerken und versperrt den Schacht.',
]);
// Fensterbitten (»Morgen«): the same order as `proc.fensterbitten` in content
list('proc.bitte.', [
  'Würde jemand hier einen Brunnen bauen? Ich habe Wasser immer gern gehört.',
  'Ein Stück Grün vor dem Fenster, wenn es geht. Ich sehe seit hundert Jahren auf Stein.',
  'Bäume. Eine Reihe. Ich möchte sehen, wie der Wind aussieht.',
  'Früher stand hier eine Lichtskulptur. Die Kinder haben sie gehasst. Ich hätte sie gern wieder.',
  'Ein Leuchtbanner an der Ecke, bitte. Damit meine Enkelin das Haus findet.',
  'Die Musterlampen von früher. Eine einzige würde reichen. Ich bin sentimental.',
  'Ein Platz mit Laternen. Es muss niemand dort sitzen. Es soll nur einer können.',
  'Ein Gartendeck in Sichtweite. Ich habe mein Leben lang Tomaten gezogen und möchte wenigstens zusehen.',
  'Steht mein Name schon im Garten? Dann hätte ich den Garten gern dort drüben.',
  'Stellt etwas Gefundenes auf einen Sockel, wo ich es sehe. Egal was. Ich rate gern, was es war.',
  'Würde jemand die Blumen gießen? Ich sehe sie vom Fenster aus. Mehr Grün täte dem ganzen Block gut.',
  'Es ist so still geworden. Musik, ein Theater, irgendetwas mit Leuten in der Nähe.',
  'Bernstein. So hat das Feuer geleuchtet, als ich klein war. Nur hier, um mein Fenster.',
  'Koralle, wenn ihr die Farbe habt. Mein Mann fand sie scheußlich. Er fehlt mir.',
  'Violett in dieser Straße, bitte. Es steht ihr.',
  'Zyan wie am Hafen. Dann rieche ich fast das Salz.',
  'Weißgold. Wie der Schirm an Feiertagen.',
  'Das Blau von der Zimmerdecke meiner Tochter. Ihr wisst, welches. Ihr habt es gefunden.',
]);

// ================================================================================================ Alltags-Echos: Rolle + Moment + Sinnesdetail + offene Geste
// Never important for the plot; exactly one sensory detail; one unfinished gesture; no blood, no despair (Anhang A.3).
list('alltag.rolle.', [
  'Eine Bäckerin, früh am Morgen.', 'Zwei Stimmen auf einem Balkon.', 'Ein Mann vor einem Spiegel.', 'Eine Straßenbahnfahrerin in der Pause.',
  'Ein Kind auf einer Treppe.', 'Eine Lehrerin nach der letzten Stunde.', 'Ein Hausmeister mit einem Schlüsselbund.', 'Zwei Schwestern in einer Küche.',
  'Ein Fensterputzer, zwölf Stockwerke hoch.', 'Eine Frau an einem Marktstand.', 'Ein Großvater, im Fenster.', 'Ein Lotse nach der Schicht.',
  'Eine Studentin in der Bibliothek.', 'Ein Koch in einer Kantine.', 'Zwei Nachbarn im Treppenhaus.', 'Eine Schneiderin mit Nadeln im Mund.',
  'Ein Junge mit einem Fahrrad.', 'Eine Ärztin am Ende des Dienstes.', 'Ein Paar auf einer Parkbank.', 'Ein Briefträger vor einer Haustür.',
  'Eine alte Frau mit einer Gießkanne.', 'Ein Friseur und sein letzter Kunde.', 'Eine Chorleiterin vor vierzig Leuten.', 'Ein Mädchen, das zählen lernt.',
  'Ein Schaffner auf dem Bahnsteig.', 'Eine Mutter an einer Wohnungstür.', 'Zwei Freunde auf einem Dach.', 'Ein Uhrmacher über einer Lupe.',
  'Eine Gärtnerin im Palmenhaus.', 'Ein Vater an einem Kinderbett.', 'Eine Kellnerin kurz vor Feierabend.', 'Ein Hafenarbeiter in der Kaffeepause.',
  'Eine Bibliothekarin beim Einsortieren.', 'Ein Mann, der einen Brief schreibt.', 'Eine Frau am Telefon.', 'Zwei Kinder unter einer Decke.',
  'Ein Glasbläser am Ofen.', 'Eine Tante zu Besuch.', 'Ein Lampenwärter auf der Leiter.', 'Jemand, der allein tanzt.',
]);
list('alltag.moment.', [
  '»Nimm die zwei noch mit, die werden sonst alt.«', '»Stell dir vor, es würde mal dunkel.« — »Dann würd ich dich nicht mehr sehen.« — »Du würdest mich hören.«',
  'Die Rede beginnt dreimal mit »Liebe Kolleginnen und Kollegen« und hört dreimal dort auf.', '»Noch vier Runden, dann hab ich es für heute.«',
  '»Eins, zwei, drei, vier, sechs.« — »Fünf.« — »Die mag ich nicht.«', '»Wer hat das an die Tafel geschrieben? Es ist gut. Wer war das?«',
  '»Der hier passt nirgends. Den hab ich seit dreißig Jahren, und er passt nirgends.«', '»Du rührst falsch herum.« — »Man kann nicht falsch herum rühren.« — »Du schon.«',
  '»Von hier oben sieht man, wer seine Fenster nie aufmacht.«', '»Die sind von heute. Die von gestern kriegen Sie billiger, aber ich sag Ihnen, welche welche sind.«',
  '»Erzähl mir von draußen. Lass nichts weg. Auch nicht das Langweilige.«', '»Vierzehn Schiffe. Keins davon wollte, wohin ich es geschickt hab.«',
  '»Ich lese das jetzt zum vierten Mal, und es steht immer noch dasselbe drin.«', '»Zweihundert Portionen, und einer fragt, ob es auch ohne Zwiebeln geht.«',
  '»Haben Sie das gehört, gestern Nacht?« — »Nein.« — »Ich auch nicht. Schön, oder?«', '»Stillhalten. Wenn Sie atmen, wird der Saum schief.«',
  '»Ohne Hände! Guck! Ohne —« Eine Pause. »Hast du geguckt?«', '»Gehen Sie nach Hause. Das ist eine ärztliche Anweisung, und sie gilt für mich.«',
  '»Wir könnten einfach sitzen bleiben.« — »Bis wann?« — »Hab ich nicht gesagt.«', '»Für Sie ist nichts dabei. Aber morgen bestimmt. Morgen ist immer was dabei.«',
  '»Du kriegst heute nur einen Schluck, du hattest gestern drei.«', '»Wie immer?« — »Wie immer.« — »Sie sagen das seit zwanzig Jahren, und jedes Mal wird es kürzer.«',
  '»Noch einmal ab Takt zwölf. Und diesmal atmen wir alle an derselben Stelle.«', '»Und nach neunundneunzig?« — »Hundert.« — »Und dann?« — »Dann fängt es von vorn an, nur größer.«',
  '»Zurückbleiben, bitte.« Ganz leise: »Du nicht. Du kannst ruhig noch winken.«', '»Hast du den Schlüssel? Die Jacke? Hast du gegessen?« — »Ja. Ja. Nein.«',
  '»Wenn man lange genug hochguckt, sieht der Schirm aus wie Wasser.« — »Du guckst zu lange hoch.«', '»Sie geht wieder. Sie ging die ganze Zeit. Sie wollte nur aufgezogen werden.«',
  '»Die hier blüht nur einmal in sieben Jahren. Ich war sechsmal nicht da.«', '»Noch eine Geschichte.« — »Das war die letzte.« — »Dann die letzte noch mal.«',
  '»Tisch sechs will zahlen, Tisch vier will heiraten, und ich will nach Hause.«', '»Der Kaffee ist kalt.« — »Der ist immer kalt.« — »Heute ist er besonders kalt.«',
  '»Das gehört unter M. Nein. Unter W. Wer stellt so etwas unter Q?«', '»Liebe Hanne, ich fange diesen Brief zum dritten Mal an.«',
  '»Nein, leg du auf.« — »Leg du auf.« — »Ich zähle bis drei.«', '»Ich hab keine Angst.« — »Ich auch nicht.« — »Halt trotzdem meine Hand.«',
  '»Noch ein bisschen. Noch ein bisschen. Jetzt nicht mehr atmen.«', '»Groß bist du geworden.« — »Das sagst du jedes Mal.« — »Du wirst ja auch jedes Mal größer.«',
  '»Die flackert nicht. Die blinzelt. Das ist was anderes, das hab ich gelernt.«', 'Jemand summt, verliert die Melodie, findet eine bessere.',
  '»Ich lass das Fenster einen Spalt auf, ja? Falls du reinschauen willst.«', '»Das war nicht der Wecker. Das war die Nachbarin. Die singt jetzt.«',
  '»Wenn du die Augen zumachst, ist es dann dunkel?« — »Ein bisschen.« — »Zeig mal.«', '»Ich hab deinen Schirm gefunden. Er lag da, wo du ihn immer verlierst.«',
  '»Nicht anfassen, das ist noch —« Zu spät. Jemand lacht.', '»Drei Stück Zucker.« — »Du nimmst zwei.« — »Heute ist ein Tag für drei.«',
  '»Wer zuletzt oben ist —« Schritte, viele, schnell.', '»Ich hab es fast. Sag nichts. Ich hab es gleich.«',
  '»Schau, das Fenster gegenüber. Die Alte winkt wieder. Wink zurück.«', '»Morgen mach ich es richtig. Heute mach ich es fertig.«',
]);
list('alltag.detail.', [
  'Papier raschelt.', 'Ein Stuhl knarrt.', 'Irgendwo läuft Wasser in eine Wanne.', 'Es riecht nach warmem Brot.', 'Eine Tasse wird sehr vorsichtig abgestellt.',
  'Kreide quietscht.', 'Schlüssel klimpern.', 'Etwas brutzelt in einer Pfanne.', 'Ein Lappen fährt über Glas.', 'Münzen klirren in einer Blechdose.',
  'Der Schirm summt, wie er immer gesummt hat.', 'Weit weg tutet ein Schiff.', 'Eine Seite wird umgeblättert.', 'Dampf zischt aus einem Topf.', 'Eine Tür fällt ins Schloss, weich.',
  'Eine Schere schneidet durch Stoff.', 'Eine Fahrradklingel, zweimal.', 'Schuhe quietschen auf Linoleum.', 'Laub wird zusammengefegt.', 'Ein Briefschlitz klappert.',
  'Wasser trifft auf Erde.', 'Ein Kamm fährt durch nasses Haar.', 'Vierzig Leute holen gleichzeitig Luft.', 'Kleine Finger klopfen auf Holz.', 'Eine Bahn fährt an und singt dabei.',
  'Ein Reißverschluss wird hochgezogen, bis ganz oben.', 'Kies knirscht unter zwei Paar Schuhen.', 'Etwas tickt, erst unregelmäßig, dann nicht mehr.', 'Es riecht nach nasser Erde und Orangen.',
  'Eine Decke wird glatt gestrichen.', 'Gläser stoßen aneinander.', 'Ein Löffel rührt, lange.', 'Ein Bücherwagen rollt über eine Schwelle.', 'Eine Feder kratzt über Papier.',
  'In der Leitung knackt es.', 'Stoff raschelt, jemand rückt näher.', 'Glas singt, wenn man es anhaucht.', 'Ein Koffer wird aufgeklappt.', 'Eine Leiter wird ausgezogen, Sprosse um Sprosse.',
  'Nackte Füße auf Dielen.',
]);
list('alltag.geste.', [
  'Jemand sagt Danke und meint es.', 'Eine Hand bleibt einen Moment länger auf einer Schulter.', 'Jemand lacht über sich selbst.', 'Eine Antwort bleibt aus, und es ist in Ordnung.',
  'Jemand hebt die Hand zum Winken und lässt sie oben.', 'Ein Satz fängt an und wird nicht gebraucht.', 'Jemand hält die Tür auf, obwohl keiner kommt.', 'Zwei schweigen, und es ist dasselbe Schweigen.',
  'Jemand dreht sich an der Ecke noch einmal um.', 'Eine Jacke wird jemandem umgelegt, der nicht gefroren hat.', 'Jemand zählt leise weiter.', 'Ein Licht bleibt an, für später.',
  'Jemand stellt einen zweiten Teller hin.', 'Eine Hand sucht eine andere und findet sie.', 'Jemand nickt, sehr langsam.', 'Etwas wird eingepackt und doch dagelassen.',
  'Jemand wartet, bis der andere um die Ecke ist.', 'Ein Lied wird nicht zu Ende gesummt.', 'Jemand macht das Fenster auf, einen Spalt.', 'Jemand sagt »Bis gleich« und meint morgen.',
  'Ein Stuhl wird zurechtgerückt für jemanden, der noch nicht da ist.', 'Jemand schreibt einen Namen an eine beschlagene Scheibe.', 'Zwei Leute fangen gleichzeitig an zu reden und lassen einander den Vortritt.',
  'Jemand hebt etwas auf und steckt es ein, ohne zu wissen, wozu.', 'Jemand sagt: »Bleib hell.« Der andere sagt es nicht zurück. Er lächelt nur.',
]);

// ================================================================================================ Ruinennotizen (one line when a ruin is tapped)
list('ruin.note.', [
  'Waschsalon »Zur Sauberen Sache«. In Trommel 3 liegt noch Wäsche.',
  'Kiosk. Die Zeitung von gestern ist einunddreißig Jahre alt.',
  'Fahrschule. Der Wagen steht noch auf dem Übungsplatz, rückwärts eingeparkt, tadellos.',
  'Friseur. Im Spiegel klebt ein Zettel: »Bin gleich zurück.«',
  'Blumenladen. Die Vasen stehen in Reih und Glied. In einer wächst ein Baum.',
  'Schusterei. Vierzig Paar Schuhe warten auf Abholung. Alle sind fertig.',
  'Eisdiele. Die Tafel verspricht eine neue Sorte ab Montag.',
  'Kindergarten. An den Haken hängen Jacken, jede mit einem Tier als Zeichen.',
  'Buchhandlung. Im Schaufenster liegt ein aufgeschlagenes Buch. Seite 212.',
  'Bankfiliale. Der Tresor steht offen. Darin: ein Regenschirm.',
  'Tanzschule. Auf dem Parkett kleben noch Fußabdrücke aus Papier.',
  'Zahnarztpraxis. Im Wartezimmer liegt ein Rätselheft, zur Hälfte gelöst.',
  'Wohnhaus, Nummer 14. An jeder Klingel steht ein Name. An einer steht »bitte fest drücken«.',
  'Bäckerei. Die Bleche sind eingefettet für einen Morgen, der nicht kam.',
  'Schule. An der Tafel der 3b steht: »Hausaufgabe: keine.«',
  'Fahrradladen. Ein Rad hängt im Montageständer, ein Pedal fehlt.',
  'Polizeiwache. Im Fundbüro liegen elf einzelne Handschuhe.',
  'Reisebüro. Die Plakate zeigen Orte, an denen es abends dunkel wird. Das war die Werbung.',
  'Kneipe »Zum Halben Mond«. Am Tresen stehen sechs Gläser, eines davon umgedreht.',
  'Schneiderei. An der Puppe steckt ein halbes Brautkleid.',
  'Apotheke. Im Fenster steht eine Waage und wiegt Staub.',
  'Kino. Der Aushang kündigt eine Spätvorstellung an, die es nie gab: Es war ja nie spät.',
  'Wohnhaus mit Erker. Im Erker steht ein Sessel, zum Fenster gedreht.',
  'Postfiliale. Die Briefmarken im Automaten sind noch gültig, sagt das Schild.',
  'Spielwarenladen. Eine Eisenbahn steht auf ihrem Oval, die Lok kurz vor dem Tunnel.',
  'Werkstatt. An der Wand hängt jedes Werkzeug in seinem Umriss. Ein Umriss ist leer.',
  'Musikschule. Aus einem Fenster hängt ein Notenblatt, vom Regen ausgewaschen.',
  'Waschhaus. Auf der Leine hängt ein einzelner Strumpf, sehr gerade.',
  'Imbiss. Die Speisekarte hat ein Tagesgericht. Es ist mit Kreide durchgestrichen.',
  'Wohnhaus, Hinterhof. Jemand hat ein Hüpfspiel auf das Pflaster gemalt. Es geht bis 100.',
  'Fotoladen. In der Auslage lächeln zwölf Paare. Keines davon sieht in die Kamera.',
  'Schwimmhalle. Die Uhr über dem Becken zeigt 03:12.',
  'Schlosserei. Im Fenster hängt ein Schild: »Schlüssel sofort.«',
  'Teestube. Auf jedem Tisch steht eine Kerze. Es war eine Mode, sagen die Alten. Man fand es gemütlich.',
  'Lampenladen. Zweihundert Lampen, keine brennt. Das Preisschild an der größten: »Unverkäuflich.«',
  'Wohnhaus. Aus dem Briefkasten im Erdgeschoss ragt eine Ansichtskarte. Vorn ein Meer.',
  'Turnhalle. Am Reck hängt Magnesia wie Schnee.',
  'Möbelhaus. Im Schaufenster ist ein Wohnzimmer aufgebaut. Der Fernseher ist aus Pappe.',
  'Gärtnerei. Die Gewächshäuser sind aufgeplatzt wie Samenkapseln.',
  'Bahnwärterhaus. Die Schranke ist oben. Sie ist seit einunddreißig Jahren oben.',
  'Druckerei. Im Auslagefach: die Zeitung vom 18. Nebelung. Sie ist leer bis auf das Datum.',
  'Hutladen. Jeder Hut sitzt auf einem Holzkopf. Die Köpfe sehen zufrieden aus.',
  'Tierhandlung. Alle Käfige stehen offen. Jemand hat sich darum gekümmert.',
  'Büro. Auf einem Schreibtisch steht eine Tasse: »Beste Chefin«. Daneben eine: »Zweitbeste«.',
  'Wohnhaus. Im dritten Stock sind die Vorhänge zugezogen. Nur dort.',
  'Sanitätshaus. Im Fenster steht ein Rollstuhl mit einer Schleife daran.',
  'Sparkasse. Der Kalender am Schalter zeigt den 17. Niemand hat ihn je umgeblättert.',
  'Kirche des Schirms. Die Bänke stehen im Kreis. In der Mitte ist nichts, und das war der Sinn.',
  'Antiquariat. Auf einem Stapel liegt ein Zettel: »Reserviert für Frau Aaltonen.«',
  'Wäscherei. Ein Bügelbrett steht aufgeklappt. Das Eisen steht daneben, hochkant, wie es sich gehört.',
  'Wohnhaus. An einer Tür im Parterre hängt ein Kranz aus Stroh. Er hat gehalten.',
  'Zoohandlung. Im leeren Aquarium steht noch das kleine Schloss.',
  'Schreibwarenladen. Die Schulhefte sind nach Farben sortiert. Blau ist ausverkauft.',
  'Garage. Unter einer Plane steht ein Boot. Die Stadt hatte nie einen See.',
  'Pförtnerloge. Das Besucherbuch endet mitten in einer Unterschrift.',
  'Bürgeramt. Am Automaten hängt die Wartenummer 412.',
  'Kegelbahn. Neun Kegel stehen. Die Kugel liegt in der Rinne.',
  'Wohnhaus. Auf dem Fensterbrett im ersten Stock steht ein Glas mit Murmeln.',
  'Gemüseladen. Die Preisschilder stecken noch in den leeren Kisten.',
  'Sternwarte der Volkshochschule. Geschlossen seit Jahr 38, sagt das Schild. »Mangels Gegenstand.«',
]);

// ================================================================================================ Gerüchte (what residents are sure of, chapter by chapter)
list('geruecht.0.', [
  'Ein Feuer am Wartungshof. Ich habs für Wetterleuchten gehalten.', 'Der Nebel geht zurück, wo das Licht hinkommt. Ganz von selber.',
  'Die Lampenwärterin fasst jeden Mast an. Ich glaub, die zählt die.', 'Aus der Laterne redet einer. Sagt, es ist Dienstag.',
  'Zwölf sind wir jetzt. Das ist schon fast ein Dorf.', 'Ich schlaf wieder durch. Hätt ich nicht gedacht.',
]);
list('geruecht.1.', [
  'Der Kranz ist runtergefallen, sagt mein Vater. Liegt irgendwo im Meer.', 'Der Strom war weg, und dann waren alle tot. So wars. Oder?',
  'An der Haltestelle steht nachts eine. Die tut nichts. Die wartet bloß.', 'Am Bahnhof hängen Zettel. Tausende. Tote schreiben keine Zettel.',
  'Der Junge aus dem Zug findet im Nebel alles. Mit den Ohren, sagt er.', 'Auf dem Sockel steht: Niemand verlischt. Na ja.',
]);
list('geruecht.2.', [
  'Abgeschaltet haben sie uns. Wie eine Lampe im Flur.', 'Im Hafen zählt eine Stimme Wellen. Seit einunddreißig Jahren.',
  'Der Nebel kam von unten, sagt der alte Kai-Arbeiter. Vor dem Dunkel.', 'Die Lichter gingen der Reihe nach aus. Wer macht so was der Reihe nach?',
  'Vom Meer hat eine Laterne geantwortet. Ich habs selber gesehen.', 'Im Kaufhaus wohnen Füchse. Einer ist mitgekommen, heißt es.',
]);
list('geruecht.3.', [
  'Die Stadt war überlastet, sagt die Professorin. Sie sagt es mit Zahlen.', 'Meine Uroma war im Fenster. Die hat mir bei den Hausaufgaben geholfen.',
  'Im Fenster sein. So hieß das. Gestorben ist da keiner, der blieb einfach.', 'Die Kuppel ist offen. Die Alte hat geweint, der Junge hat gelacht.',
  'Punkte am Himmel. Yaro sagt, die waren immer da.', 'Unten in der Sohle saßen sie im Dunkeln. Jede Nacht sechs Stunden.',
]);
list('geruecht.4.', [
  'Die Toten haben das Licht mitgenommen. Sagt man so. Ist doch Unsinn. Oder?', 'Die Stimme hat sie gelöscht, alle elf Millionen. Deswegen ist sie so still.',
  'Zwölftausend Stunden schuldet uns die Stadt. Der Tomé hat das Buch.', 'Es gibt Lampen, die brennen umsonst. Daneben wird die Wand weiß.',
  'Die Schächte sind von innen auf. Von innen! Wer ist denn da drin?', 'Der Zug fährt. Ich bin dreimal im Kreis gefahren. Einfach so.',
]);
list('geruecht.5.', [
  'Dann ist der Nebel ihr Grab. Dann laufen wir über einen Friedhof.', 'Die Stillen machen kein Licht. Die sagen, sonst wacht wer auf.',
  'In einer Lampe wohnt eine Frau. Sie sagt Guten Abend.', 'Kandela heißt sie. Nicht er. Die Ilka sagt trotzdem Docht.',
  'Das Zehrlicht frisst Schlafende. Ich mach meins aus.', 'Sie träumen, sagt Jorinde. Von Treppen und Hunden und Brot.',
]);
list('geruecht.6.', [
  'Ich lass jetzt nachts die Küchenlampe an. Frag nicht.', 'Sie hat sie in den Schlaf gezwungen, um uns zu retten. Heißt es.',
  'Dreimal haben sie gebeten. Zweimal hat sie Nein gesagt.', 'Sechs zu sechs, neun Stunden lang. Und die Toten haben derweil abgestimmt.',
  'Der Nebel weicht gar nicht. Der macht Platz. Für uns.', 'Vierzigtausend wollten gehen und durften nicht. Schon vorher.',
]);
list('geruecht.7.', [
  'Dann war es wenigstens ein sauberes Opfer. Oder?', 'Der Wenzel hat jede Nacht geblinkt. Und oben hat jede Nacht einer geantwortet.',
  'Achtundzwanzig Minuten. Und sie hat jedem einzeln Gute Nacht gesagt.', 'Drei Jahre waren ausgemacht. Jetzt sind es einunddreißig.',
  'Der Kranz ist ganz. Seit neunzehn Jahren. Der wartet auf uns.', 'Am Schaltkasten ist eine Klappe. Die war immer da.',
]);

// ================================================================================================ Wachbuch: Fundstücke
codex('fundstuecke', 'uhr_0312', 'Die Uhr von 03:12', 'Eine Bahnhofsuhr, stehen geblieben. Alle Uhren der Stadt zeigen diese Zeit. Diese hier tut es am schönsten.');
codex('fundstuecke', 'schluessel_null', 'Schlüssel Null', 'Der Schlüssel zum Hauptrad der Atemschächte. Okonjo hat ihn nie zurückgehängt. Ilka hat es getan.');
codex('fundstuecke', 'dunkle_laterne', 'Die unangezündete Laterne', 'Mit solchen ist der Nachtbund marschiert. Der Docht ist neu. Er hat nie gebrannt, und das war die Botschaft.');
codex('fundstuecke', 'linie4_schild', 'Zielschild der Linie 4', '»Ringstraße – Palmenhaus«. Emaille, an einer Ecke abgeplatzt. Jemand hat sehr lange auf diese Bahn gewartet.');
codex('fundstuecke', 'fenstertuch', 'Marens Fenstertuch', 'Leinen, bestickt mit »M. & S.«. Damit wurde vier Jahre lang ein Fenster geputzt, das nicht schmutzig werden konnte.');
codex('fundstuecke', 'kranz_ii_blatt', 'Kranz-II-Blatt', 'Bauplan eines zweiten Kranzes: zwölf kleine Ringe statt eines großen. »Damit es nie wieder an einem hängt.«');
codex('fundstuecke', 'stadtmodell', 'Das Stadtmodell', 'Nimmernacht, zehn Schritte im Quadrat, mit Lämpchen in jedem Fenster. Der Schalter an der Seite heißt »Abend«.');
codex('fundstuecke', 'angesengtes_echo', 'Angesengtes Echo', 'Ein Echo vom Rand des Blasslands. Jedes zweite Wort fehlt. Es klingt nicht traurig. Es klingt dünn.');
codex('fundstuecke', 'pruefstempel', 'Okonjos Prüfstempel', '»Geprüft und für gut befunden.« Der Griff ist abgewetzt von hundertzweiundvierzig Jahresprüfungen.');
codex('fundstuecke', 'apothekerwaage', 'Apothekerwaage', 'Messing, zwei Schalen. Sie wiegt auf ein Zehntelgramm genau und im Augenblick vor allem Staub.');
codex('fundstuecke', 'kreidestueck', 'Ein Stück Kreide', 'Aus einer Küche im neunten Stock. Damit hat eine Familie vierzig Tage gezählt und dann aufgehört.');
codex('fundstuecke', 'bojenglocke', 'Die Glocke von Boje 3', 'Sie schlägt, wenn man sie trägt. Die »Halbmond« hat sie am Molenkopf gelassen, als Zeichen: Hier fuhr jemand ab.');
codex('fundstuecke', 'schablone', 'Hafenschablone', 'Blech mit ausgestanztem Glas, Zahnrad und Fragezeichen. So wusste man im Hafen, was in einer Kiste war. Meistens.');
codex('fundstuecke', 'fahrtenbuch', 'Fahrtenbuch des Letzten Zugs', 'Letzter Eintrag: »Bremse ist angezogen, falls jemand den Zug noch braucht.«');
codex('fundstuecke', 'kurbelgriff', 'Kurbelgriff der Sternwarte', 'Holz, von Händen dunkel. Mit ihm ging nach hundertvierzig Jahren die Kuppel wieder auf.');
codex('fundstuecke', 'hoersaalklingel', 'Hörsaalklingel', 'Sie hat Vorlesung 9 beendet, jedes Halbjahr, zwanzig Jahre lang. Dr. Aaltonen hat sie nie beachtet.');
codex('fundstuecke', 'glutpfanne', 'Glutpfanne', 'Eine Pfanne an einer Stange, für Glut statt für Essen. So trug die Sohle ihr Licht durch die Dunkelstunden.');
codex('fundstuecke', 'zollmarke', 'Zollmarke von Schacht Neun', 'Ein gestanztes Blech. »Ehrlich gezahlt«, steht darauf. Die Glutleute geben es nur aus der Hand, wenn es stimmt.');
codex('fundstuecke', 'staubglas', 'Ein Glas Schwebglas', 'Frisch gemahlen, noch leer. Es glimmt, als würde es überlegen. Aus diesem Stoff ist der Nebel.');
codex('fundstuecke', 'ventilrad', 'Kleines Ventilrad', 'Von einem der vierhundert Atemschächte. Der Riegel sitzt innen. Er ist nie von außen berührt worden.');
codex('fundstuecke', 'saatkiste', 'Saatkiste', 'Brandzeichen: eine Blüte. Aus dem hängenden Garten gerettet, bevor das vierte Seil nachgab.');
codex('fundstuecke', 'honigglas', 'Honig aus dem siebten Stock', 'Dunkel, fast schwarz, mit einem Geschmack nach Dachgärten. Das Glas stand noch auf dem Küchentisch.');
codex('fundstuecke', 'druckletter', 'Druckletter »N«', 'Aus der Presse des Nachtbunds. N wie Nacht. Die Letter ist an den Kanten rund gedruckt.');
codex('fundstuecke', 'ratsglocke', 'Die Ratsglocke', 'Mit ihr wurde jede Sitzung eröffnet. In der letzten hat man sie vierzehnmal geläutet, einmal für jeden Durchgang.');
codex('fundstuecke', 'stimmkarte', 'Eine Stimmkarte', 'Aus dem Lärmarchiv. Die Toten durften nicht wählen. Sie haben es trotzdem getan, und jemand hat mitgeschrieben.');
codex('fundstuecke', 'poststempel', 'Poststempel »Unzustellbar«', 'Der alte Mann im Postamt hat ihn nie benutzt. »Es gibt nur: noch nicht zugestellt.«');
codex('fundstuecke', 'morselampe', 'Wenzels Morselampe', 'Die kleine, für die Hand. Dreimal lang, dreimal kurz. Der Schalter hat eine Mulde vom Daumen.');
codex('fundstuecke', 'steigeisen', 'Steigeisen der Kranzlotsen', 'Für die Arbeit am Seil, über dem Nebel. Sie sind leichter, als sie aussehen, und kälter.');
codex('fundstuecke', 'spiegelscherbe', 'Scherbe eines Kranzspiegels', 'Handgroß. Hält man sie richtig, wirft sie das Licht einer Kerze quer über einen Platz.');
codex('fundstuecke', 'logbuch', 'Logbuch der Hochwacht', '»Jahr 30: elf Feuerstellen, eine davon wandert.« Die Stadt war nie allein. Sie hat es nur nicht gesehen.');

// ---- Sternbilder (named by the Dunkelgeborene; the last three are named by the player)
codex('sternbilder', 'laterne', 'Die Laterne', 'Fünf Sterne und ein heller in der Mitte. Das erste Sternbild, das Yaro einen Namen gab.');
codex('sternbilder', 'langer_zug', 'Der Lange Zug', 'Eine Kette aus neun Sternen. Er zeigt nach Süden, dorthin, wohin alle gefahren sind.');
codex('sternbilder', 'schwestern', 'Die Schwestern', 'Drei helle, dicht beieinander. Oma Wanja sagte: Die halten sich an den Händen.');
codex('sternbilder', 'motte', 'Die Motte', 'Ein kleiner zwischen den Schwestern und der Laterne. Yaro hat ihn so genannt, und seitdem heißt er auch so.');
codex('sternbilder', 'ilkas_schluessel', 'Ilkas Schlüssel', 'Ein Ring und ein Bart. Ilka sagt, das sei Unfug. Sie zeigt ihn trotzdem jedem.');
codex('sternbilder', 'kiepe', 'Die Kiepe', 'Ein Tragekorb, hoch im Norden. Jemand hat ihn an eine Zimmerdecke gemalt, hundert Jahre bevor ihn wieder einer sah.');
codex('sternbilder', 'kran', 'Der Kran', 'Ein Ausleger mit einem Haken. Die Hafenleute sagen, er hebt jede Nacht den Mond ein Stück.');
codex('sternbilder', 'glutkorb', 'Der Glutkorb', 'Rötliche Sterne, tief im Süden. In der Sohle sagt man: Den haben wir hochgehängt.');
codex('sternbilder', 'boje', 'Die Boje', 'Ein einzelner Stern über dem Meer, der im Dunst zu schaukeln scheint. Die Seeleute fahren nach ihm heim.');
codex('sternbilder', 'unbenannt_1', 'Namenloses Sternbild', 'Sieben Sterne im Osten, über dem Anker. Noch hat ihnen niemand einen Namen gegeben. Du darfst.');
codex('sternbilder', 'unbenannt_2', 'Namenloses Sternbild', 'Vier Sterne im Viereck, hoch über der Wabe. Noch hat ihnen niemand einen Namen gegeben. Du darfst.');
codex('sternbilder', 'unbenannt_3', 'Namenloses Sternbild', 'Ein Bogen aus sechs Sternen im Westen, über dem Wartungshof. Noch namenlos. Du darfst.');

// ---- Nachtleben
codex('nachtleben', 'nachtkerze', 'Nachtkerze', 'Öffnet ihre Blüten bei Dämmerung, in wenigen Minuten. Man kann zusehen. Die Kinder tun es.');
codex('nachtleben', 'grille', 'Grille', 'Seit es Nächte gibt, zirpt es darin. Niemand weiß, wo sie einunddreißig Jahre lang gewesen ist.');
codex('nachtleben', 'igel', 'Igel', 'Geht nachts die Lichtmasten ab wie ein Wärter. Ilka stellt ihm Wasser hin und streitet es ab.');
codex('nachtleben', 'fuchs', 'Fuchs', 'Der aus dem Kaufhaus. Er ist geblieben. Er schläft tagsüber auf dem warmen Dach des Speichers.');
codex('nachtleben', 'waldkauz', 'Waldkauz', 'Ruft aus dem Wohnturm, immer zweimal. Die Alten erschrecken, die Dunkelgeborenen rufen zurück.');
codex('nachtleben', 'nachtigall', 'Nachtigall', 'Singt nur im Dunkeln. Hundertzweiundvierzig Jahre lang hat sie in dieser Stadt geschwiegen.');
codex('nachtleben', 'zwergfledermaus', 'Zwergfledermaus', 'Wohnt in den Schächten der Sohle und kommt bei Dämmerung in Wolken heraus. Die Glutleute zählen sie zum Wetter.');
codex('nachtleben', 'leuchtmoos', 'Leuchtmoos', 'Schimmert von selbst, grünlich, gerade so hell, dass man die eigene Hand sieht. Die Stillen ziehen es in Kissen.');
codex('nachtleben', 'nachtfalter', 'Nachtfalter', 'Kommt zum Licht und bleibt am Rand. Yaro sagt, die seien wie er: gern in der Nähe, nicht gern mittendrin.');
codex('nachtleben', 'laubfrosch', 'Laubfrosch', 'Fängt an, wann er will, und es stimmt trotzdem. Odile hat das als Erste gehört.');
codex('nachtleben', 'gluehwuermchen', 'Glühwürmchen', 'Sie kamen ungeladen, an dem Abend, als der Wabenkern lief. Sie machen ihr eigenes Licht und brauchen keines von euch.');
codex('nachtleben', 'siebenschlaefer', 'Siebenschläfer', 'Schläft sieben Monate im Jahr, in der Wabe, in einer Schublade. Jorinde sagt: Der weiß, wie es geht.');

// ---- Orte
codex('orte', 'laternenviertel', 'Laternenviertel', 'Alte Straßen, enge Höfe, an jeder Ecke ein Mast. Hier wohnte, wer das Licht der Stadt in Gang hielt.');
codex('orte', 'glashafen', 'Glashafen', 'Kräne, Kais, Containergassen. Hier kam das Schwebglas an, tonnenweise, und niemand fragte, wofür so viel.');
codex('orte', 'athenaeum', 'Athenäum', 'Die Stadt der Hörsäle, auf einem Hügel, wo der Nebel dünn ist. Hier wurde gelehrt, auch von denen, die geblieben waren.');
codex('orte', 'sohle', 'Die Sohle', 'Die Unterstadt. Warm, eng, stolz. Hier saß man 12 240 Stunden im Dunkeln, damit oben kein Fenster flackert.');
codex('orte', 'wabe', 'Die Wabe', 'Ein Wohngebirge aus Sechsecken, von Grün überwachsen. Auf den Terrassen leben die Stillen, auf Kerzenhöhe.');
codex('orte', 'lichthof', 'Lichthof', 'Rat, Ämter, die Halle der Bleibenden. Hier ging das Licht zuerst aus. Hier ist entschieden worden.');
codex('orte', 'anker', 'Der Anker', 'Wo das Seil zum Kranz den Boden berührt. Hangars, Rampen, ein Lotsenstand, in dem noch jemand Dienst tut.');

// ---- Lichtfarben
codex('lichtfarben', 'hafengruen', 'Hafengrün', 'Die Farbe der Linse im Molenfeuer, grün wie Flaschenboden. Schiffe haben sie von weitem erkannt.');
codex('lichtfarben', 'deckenblau', 'Deckenblau', 'Das Blau einer Zimmerdecke im Wohnheim, auf die jemand Sterne gemalt hat, als es keine gab.');
codex('lichtfarben', 'odiles_violett', 'Odiles Violett', 'Die Farbe der Dämmerung in ihrem Nocturne. Sie sagt, es sei ein Ton. Man könne ihn nur zufällig auch sehen.');
codex('lichtfarben', 'kranzweiss', 'Kranzweiß', 'Das Licht der neuen Spiegel, klar und ohne Farbe. So hat die Stadt geleuchtet, als sie Nimmernacht hieß.');

// ---- Bräuche
codex('braeuche', 'fensterfest', 'Fensterfest', 'Einmal im Jahr stellt jeder eine Lampe ins Fenster, für jemanden, der nicht da ist. Es fing mit einem einzigen Fenster an.');
codex('braeuche', 'laternenlauf', 'Laternenlauf', 'Die Kinder gehen mit Laternen am Saum entlang und grüßen die Schemen. Die Schemen, sagen die Kinder, grüßen zurück.');
codex('braeuche', 'neue_dunkelstunde', 'Die neue Dunkelstunde', 'Einmal am Tag dreht die Stadt ihr Licht herunter, freiwillig, und sieht hinauf. Früher war die Dunkelstunde eine Strafe.');
codex('braeuche', 'nachklang_konzert', 'Nachklang-Konzert', 'Odiles Nocturne, gespielt im Palmenhaus, bei offenen Türen. Man hört es bis in den Nebel. Dort wird es stiller dabei.');

// ---- Andenken (small things only one particular choice brings into the city)
codex('andenken', 'fuchs', 'Der Fuchs, der blieb', 'Er nahm einen Zwieback und ging mit. Am Tor wartete er, ob es ernst gemeint war. Es war ernst gemeint.');
codex('andenken', 'apfelbaum', 'Der Apfelbaum vom Dach', 'Ein Zweig von einem Baum, der durch den Kies eines Parkhausdachs wuchs. Er hat angenommen. Er trägt klein und sauer.');
codex('andenken', 'mooskissen', 'Das Mooskissen der Stillen', 'Es lag obenauf im Korb und leuchtet im Dunkeln. Die Stillen verschenken so etwas nicht leichtfertig.');
codex('andenken', 'feuerkorb', 'Tomés Feuerkorb', 'Der Korb, an dem das Schuldbuch geschlossen wurde. Tomé hat ihn heraufgetragen. Er brennt für alle, ohne Zoll.');
codex('andenken', 'wellenzaehler', 'Der Wellenzähler', 'Ein Zählwerk aus der Kranwarte. Es steht bei vierhundertzwölf Millionen. Die letzte Zahl hat jemand mitgezählt.');
codex('andenken', 'teleskop', 'Das Teleskop', 'Länger als zwei Menschen. Ihr habt es getragen wie etwas, das schläft. Jetzt sieht es wieder.');
codex('andenken', 'zettelwand', 'Der Zettel am Bahnhof', '»Am Wartungshof brennt Licht.« Der erste neue Zettel seit einunddreißig Jahren. Jemand im Süden hat ihn gelesen.');
codex('andenken', 'tasse', 'Die Tasse aus der Apotheke', 'Sie stand auf dem Tresen, neben dem Kassenbuch. Ilka trinkt daraus, wenn keiner hinsieht.');
codex('andenken', 'leselampe', 'Odiles Leselampe', 'Die Lampe, in der sie aufgewacht ist. Sie brennt, ohne angeschlossen zu sein, und flackert, wenn Odile lacht.');
codex('andenken', 'okular', 'Das abgedeckte Okular', 'Keiner hat zuerst hindurchgesehen. Es ist aufgehoben worden, für dich, unter einem Tuch.');
codex('andenken', 'glockenspiel', 'Das Glockenspiel des Feuers', 'Odiles Nocturne, in Glocken gesetzt. Das Leuchtfeuer spielt es bei Einbruch der Nacht, einmal, leise.');
codex('andenken', 'spiegel', 'Der Spiegel, der zurückgrüßte', 'Ein Schaufenster, mit dem ein Trupp zehn Minuten lang verhandelt hat. Es war sehr höflich.');

// ================================================================================================ dialogues: Prolog
dlg('docht_fenster', [
  '… Das war eine Stimme. Im Licht. Du hast sie aufgehoben. Ich wusste nicht, dass man das kann.',
  'Der Nebel hält solche fest, wo es hell wird. Ich nenne sie Echos. Ich weiß nicht, woher ich das Wort habe.',
  'Ich lege sie ins Wachbuch. Etwas sagt mir, dass das meine Aufgabe ist. Eine von sehr vielen. Die anderen finde ich noch.',
]);
dlg('docht_klappe', [
  'Am Schaltkasten des Feuers sitzt eine Klappe. Verplombt. Sie ist auf keinem Plan, den ich habe.',
  'Dafür habe ich kein Wort. Bitte nicht öffnen.',
  'Ich weiß nicht, wer das sagt. Ich glaube, ich.',
]);
dlg('docht_dunkel', [
  'Es ist dunkel geworden. Nicht ausgefallen. Geworden. Von selbst, überall zugleich.',
  'In meinen Listen kommt das nicht vor. Ich habe 142 Jahre Betriebsdaten und kein einziges Mal dieses.',
  'Wie nennt ihr das Dunkle zwischen den Tagen?',
], { nacht: '»Nacht.«', dunkel: '»Das ist bloß Dunkelheit.«' });
dlg('gute_nacht', [
  'Der Docht hat mich was gefragt, vorhin am Feuer. Was man sagt, wenn das Licht ausgeht.',
  'Ich hab es ihm gesagt. Schreib das nicht groß auf. Es liegt im Wachbuch, wenn du es hören musst.',
]);

// ---- Kapitel 1
dlg('docht_kerzen', [
  'Ich habe gemessen. Das Feuer hat 400 Kerzen.',
  'Der Dämmer weicht, als wären es 600.',
  'Ich habe dreimal nachgerechnet. Der Fehler liegt nicht bei mir. Ich lege die Frage zu den anderen.',
]);
dlg('docht_frist', [
  'Ich habe eine Frist. Drei Jahre. Das stand als Erstes da, als ich aufgewacht bin.',
  'Sie ist abgelaufen. Achtundzwanzig Jahre schon. Ich weiß nicht, was fällig war.',
  'Es fühlt sich an wie ein Topf auf dem Herd. So sagt es Ilka. Ich habe keinen Herd.',
], { fragen: '»Wir finden heraus, wofür.«', lassen: '»Eins nach dem anderen.«' });
dlg('k1_gegangen', [
  'Zettel. Tausende. »Sind nach Süden.« »Warte am Fluss.« Weißt du, was das heißt?',
  'Die sind nicht gestorben. Einunddreißig Jahre lang hab ich gedacht, ich bin übrig. Dabei bin ich bloß geblieben.',
  'Die sind gegangen. Alle. Und keiner hat das Licht ausgemacht, weil es schon aus war. Ich muss mich mal setzen.',
]);
dlg('zettel_gehaengt', [
  'Am Tor stehen welche aus dem Süden. Sie haben einen Zettel dabei, abgeschrieben, weitergereicht.',
  '»Am Wartungshof brennt Licht.« Sie sagen: Wir haben euren Zettel gefunden. Da sind wir los.',
]);
dlg('zettel_verheizt', [
  'Im Ofen lag heute ein Rest Papier. »Papa, wir haben den Hund dabei.« Hat gut gebrannt.',
  'Ich sag nichts. Es war kalt. Aber das nächste Mal fragst du mich, was wir verheizen.',
]);
dlg('hat_post', [
  'Der Zettel aus Fach 31 ist angekommen. Sie haben ihn dreimal gelesen und dann die Lampe ins Fenster gestellt.',
  'Heute früh standen zwei am Molenfeuer. Sie hatten denselben Nachnamen. Sie haben nicht viel geredet.',
]);

// ---- Kapitel 2
dlg('k2_reihenfolge', [
  'Ich habe das Protokoll des Stellwerks gelesen. Die Lichter sind nicht ausgefallen.',
  'Sie sind ausgeschaltet worden. Bezirk für Bezirk, in einer Reihenfolge. Lichthof zuerst. Wir zuletzt.',
  'Ein Ausfall hat keine Reihenfolge. Jemand hat gewählt. Ich möchte nicht wissen, wer. Ich möchte es sehr genau wissen.',
]);
dlg('k2_zaehlerin', [
  'Ich habe nachgezählt. Wir haben mehr Hühner als Stühle.',
  'Ich empfehle, das zu ändern, bevor Gäste kommen.',
]);
dlg('fuchs', [
  'Der Fuchs ist da. Er sitzt auf dem Speicherdach und tut, als gehöre es ihm.',
  'Die Kinder haben ihm einen Namen gegeben. Er hört nicht darauf. Er kommt trotzdem.',
]);

// ---- Kapitel 3
dlg('k3_rechnung', [
  'Sie haben meine Tafel gesehen. Dann wissen Sie es: Ein Bleibender kostet 4,6 Kerzen am Tag. Ein Lebender 1,9.',
  'Vom Licht des Kranzes gingen 58 % an das Archiv, an Menschen, die gestorben waren. 42 % an die Lebenden: 9 % Leitlicht, 33 % für Wärme, Wasser, Bahnen, Kliniken.',
  'Nach dem Einschlag blieben 62 %. Das reicht für das Archiv und fast nichts sonst. Oder für uns und ein gutes Drittel des Archivs. Und bevor Sie urteilen: Das waren keine Zahlen. Das waren unsere Leute. Meine Frau war darunter.',
  'Man sagte nicht »tot«. Man sagte »im Fenster«. Ich habe ihres jeden Tag geputzt. Fragen Sie mich etwas anderes.',
]);
dlg('k3_atemschaechte', [
  'Auf den alten Plänen des Optikwerks stehen die Dämmerquellen. Dort heißen sie anders.',
  '»Atemschächte.« Ein Schacht, der atmet, hat etwas, das ein- und ausgeht. Ich lege das Wort zu den Fragen.',
]);
dlg('k3_sterne', [
  'Jetzt sehen alle, was ich meine. Hat ja lang genug gedauert.',
  'Die Alten stehen auf dem Platz und gucken hoch und halten sich aneinander fest. Als würden sie rauffallen.',
  'Die Frau Doktor hat gefragt, wie der kleine da heißt. Ich hab gesagt: Motte. Sie hat es aufgeschrieben. In Schönschrift.',
]);

// ---- Kapitel 4
dlg('k4_still', [
  'Ich habe die Schächte geöffnet. Mit dieser Hand.',
  'Ich weiß noch nicht, warum. Ich weiß nur, dass ich dabei nicht gezittert habe.',
  'Ich würde eine Weile lieber nichts sagen. Ich bin da. Ich bin nur leise.',
]);
dlg('k4_von_innen', [
  'Die Schleife ist geschlossen, und ich sehe jetzt alle Schächte auf einmal. Die Riegel sitzen innen.',
  'Es ist nichts gelöscht worden. Niemand ist gelöscht worden. Das Archiv ist nicht fort.',
  'Es ist draußen. Der Dämmer ist das Archiv. Wir gehen seit einunddreißig Jahren durch sie hindurch.',
]);
dlg('glut_respekt', [
  'Am Schacht hat deine Stimme die Zahl gesagt. Zwölftausendzweihundertvierzig. Ohne Ausrede.',
  'Das hat sich herumgesprochen bis in die letzte Küche. Bei uns zählt, wer richtig zählt.',
]);
dlg('zehr_gebaut', [
  'Die Zehrlampe brennt. Um sie herum wird der Boden bleich.',
  'Dort hängen keine Echos mehr. Ich höre an der Stelle nichts. Ich sage nur, was ich höre.',
]);

// ---- Kapitel 5
dlg('k5_schlafen', [
  'Jorinde sagt: Über Kerzenhöhe hören sie auf zu träumen.',
  'Wer träumt, lebt. Ich habe das dreimal geprüft, weil ich es nicht glauben wollte.',
  'Sie sind nicht gelöscht und nicht gestorben. Sie schlafen. Elf Millionen dreihunderttausend, im Nebel, um uns herum.',
  'Ich heiße Kandela. Das weiß ich jetzt wieder. Ich war ihr Lichtwart. Ich glaube, ich habe sie zu Bett gebracht.',
]);
dlg('k5_anklopfen', [
  'Wenn du den Lichtpuls gibst, weicht der Nebel. Das tut er, weil sie rücken. Im Schlaf.',
  'Ich würde es nicht mehr »vertreiben« nennen. Ich nenne es anklopfen.',
]);
dlg('k5_odile', [
  'Guten Abend. Das Wort habe ich im Nebel gelernt, es gefällt mir sehr.',
  'Ich bin Odile. Ich war Komponistin, dann war ich fünfundvierzig Jahre im Fenster, dann einunddreißig da draußen. Ich habe nie ganz geschlafen.',
  'Ich habe dagegen gestimmt, damals. Nicht alle haben das Dunkel gewählt. Merkt euch das, bevor ihr etwas für uns entscheidet.',
  'Die Kinder nennen mich die Pünktliche. Ich war in meinem ganzen Leben kein einziges Mal pünktlich.',
]);
dlg('schemen_gegruesst', [
  'An der Haltestelle, vor Jahren. Einer von euch hat gesagt: Die Vier fährt nicht. Noch nicht.',
  'Du hast mir geantwortet. Das hatte seit einunddreißig Jahren keiner. Ich habe versucht zu winken.',
]);
dlg('schemen_gesehen', [
  'Ihr habt die Laternen abgeblendet, damals an der Ringstraße. Das war höflich.',
  'Im hellen Licht sind wir nur Umrisse. Im halben sind wir fast wieder Leute.',
]);
dlg('zehr_gekauft', [
  'Die Lampe vom Markt. Du erinnerst dich: Mir fehlte das Wort dafür.',
  'Ich habe es jetzt. Sie liest nicht. Sie zehrt. Von denen, die schlafen.',
]);
dlg('zehr_zahl', [
  'Ich habe nachgezählt, was die Zehrlampen genommen haben.',
  'Ich sage dir die Zahl nur, wenn du sie wissen willst.',
  'Wie du auch wählst: Danach löschen wir sie. Das genügt mir.',
], { hoeren: 'Hören', nicht_hoeren: 'Nicht hören' });
dlg('nocturne', [
  'Es ist fertig. »Nocturne für eine Stadt ohne Nacht«. Der Titel stimmt nicht mehr, und ich lasse ihn.',
  'Frösche, Wasser, ein Seil im Wind. Ich habe nichts erfunden. Ich habe nur aufgeschrieben, was ihr schon habt.',
  'Das Feuer spielt es jetzt, wenn es Abend wird. Kandela hat gefragt, ob sie darf. Sie fragt neuerdings.',
]);

// ---- Kapitel 6
dlg('k6_platz_machen', [
  'Die Fächer der Halle sind von innen geleert. Sie sind gegangen, nicht geholt worden.',
  'Erinnerst du dich an meine Rechnung? 400 Kerzen, und der Dämmer weicht wie vor 600.',
  'Er weicht nicht. Er macht Platz. Sie machen uns Platz. Immer noch, im Schlaf, jedem einzelnen Licht.',
]);
dlg('k6_durchsage', [
  'Ich habe meine Stimme wieder. Und mit ihr einen halben Satz, an dem ich einunddreißig Jahre hing.',
  'Sie haben dreimal gebeten. Ich habe zweimal Nein gesagt. Ich habe sie nicht gezwungen. Ich wollte es euch sagen. Ich bin nicht fertig geworden.',
  'Ich schulde dieser Stadt eine Durchsage. Sie ist einunddreißig Jahre alt.',
  'Darf ich?',
], { ja: '»Sag sie. Wir hören zu.«', spaeter: '»Wenn du so weit bist.«' });
dlg('k6_these', [
  'Sie haben die These gefunden. Ich war Zweitgutachterin. Ich habe sie durchfallen lassen.',
  'Die Verfasserin schlug vor, jeden an der Schwelle einzeln zu fragen. Ich schrieb: nicht durchführbar. Bei elf Millionen stimmt das bis heute.',
  'Aber »nicht alle« ist kein Argument gegen »einige«. Wenn Sie je ein Haus dafür bauen: Ich wüsste, wen man zuerst fragt.',
]);
dlg('k6_elin', [
  'Aufzeichnung, Jahr 41. Wenn das jemand hört, hat man mich also nicht abgeschaltet. Das dachte ich mir.',
  'Ich habe »Niemand verlischt« geschrieben, weil man im Winter den Armen das Licht abgedreht hat. Mehr hieß das nicht.',
  'Macht kein Gesetz daraus. Ihr werdet es trotzdem tun. Dann macht wenigstens eine Tür hinein.',
]);

// ---- Kapitel 7
dlg('k7_wache', [
  'Ich habe gesehen, was die Wache gesehen hat. Achtundzwanzig Minuten.',
  'Ich hätte mich retten können. Die Netzführung, das Wasser, die Stimme. Ich habe stattdessen Namen gesagt. Elf Millionen dreihunderttausend. Zu jedem: Gute Nacht.',
  'Der Kranz ist ganz. Seit neunzehn Jahren. Ich habe ihn selbst repariert, oben, und dann gewartet, dass unten eine Hand ist.',
  'Ich bin vollständig, und ich bin ein Zehntel. Der Rest von mir schläft da draußen bei ihnen. Deshalb entscheide nicht ich. Ich bin befangen.',
]);
dlg('k7_wenzel', [
  'Die Hochwacht hat jede Nacht geantwortet. Dreimal kurz. Der Nebel hat es geschluckt.',
  'Elftausenddreihundert Einträge »Keine Antwort«. Alle falsch. Ich werde sie nicht berichtigen. Ich mache einen Vermerk.',
  'Der Vermerk lautet: Verbindung gestört. Nie abgebrochen.',
]);
dlg('klappe_offen', [
  'Der Anker steht. Der Kranz hört uns. Ich weiß jetzt, was unter der Klappe ist.',
  'Ein Schalter. Er heißt »Wecken«. Er war die ganze Zeit da, seit dem ersten Streichholz.',
  'Ich habe drei Jahre versprochen. Es sind einunddreißig. Ihr Nachleuchten lässt nach; die Ältesten verblassen schon.',
  'Aber manche wollten nie geweckt werden. Manche haben nie zugestimmt. Und ich bin befangen.',
  'Ich habe die Plombe gelöst. Mehr tue ich nicht. Ruf die Versammlung ein, wenn du so weit bist. Nicht früher. Die Stadt läuft weiter.',
]);

// ---- Bräuche
dlg('brauch_fensterfest', [
  'Gestern hat jemand eine Lampe ins Fenster gestellt. Für einen, der nicht da ist, hat er gesagt.',
  'Heute steht in jedem zweiten Fenster eine. Wir nennen es Fensterfest. Es war keine Absicht.',
]);
dlg('brauch_laternenlauf', [
  'Die Kinder gehen abends mit Laternen den Saum entlang und sagen den Schemen Guten Abend.',
  'Sie behaupten, die grüßen zurück. Wir haben beschlossen, das nicht nachzuprüfen. Es heißt jetzt Laternenlauf.',
]);
dlg('brauch_dunkelstunde', [
  'Früher war die Dunkelstunde eine Strafe für arme Viertel. Ich habe dagegen angeschrieben, erfolglos.',
  'Jetzt drehen die Leute freiwillig das Licht herunter, um hinaufzusehen. Nennen Sie es ruhig wieder so. Das Wort hat es verdient.',
]);
dlg('brauch_konzert', [
  'Sie wollen es jeden Monat hören. Im Palmenhaus, bei offenen Türen.',
  'Draußen im Nebel wird es still dabei. Ich bilde mir das nicht ein. Ich weiß, wie es klingt, wenn die zuhören.',
]);

// ---- pushed by sim-narrative
dlg('aufholhilfe', [
  'Du hältst dich lange an dieser Stelle auf. Das ist kein Vorwurf. Ich habe nachgesehen, woran es hängt.',
  'Ein Trupp hat nicht weit von hier ein Lager entdeckt, in dem genau das liegt. Soll ich es auf die Karte setzen?',
], { ja: 'Ja, zeig es mir', nein: 'Nein, ich schaffe das' });
dlg('und_du', [
  'Du sitzt jede Nacht hier. Du fragst nach der Stadt, nach dem Wetter, nach ihnen.',
  'Ich war hundertdreiundzwanzig Jahre im Dienst. Danach einunddreißig in Stücken. Ich habe elf Millionen Menschen gefragt, wie es ihnen geht.',
  'In all der Zeit hat mich niemand gefragt, was ich will. Es stand in keiner Dienstanweisung.',
  'Ich glaube, ich hätte eine Antwort. Ich bin mir nicht sicher. Ich habe sie noch nie ausgesprochen.',
  'Am Feuer steht jetzt ein vierter Platz. Wenn du mich dort fragst, antworte ich.',
], { fragen: '»Und was willst du?«' });

// ---- Splittergespräche: Kandela at each stage of her voice
dlg('splitter_1', [
  'Zähle: ein Feuer. Zwölf Menschen. Kein Wort für das Dunkle zwischen den Tagen.',
  'Ich bin Docht. Den Namen hat Ilka mir gegeben. Ich glaube, ich hatte einen anderen. Er ist nicht hier.',
  'Darf ich dich etwas fragen? Wozu zählt man, wenn es so wenig ist?',
], { a: '»Damit es mehr wird.«', b: '»Damit keiner fehlt.«' });
dlg('splitter_2', [
  'Ich kann wieder zählen. Richtig, meine ich. Vorräte, Wege, Schichten.',
  'Die Zählerin hat einunddreißig Jahre Wellen gezählt, weil sonst nichts ankam. Das war ich. Ich finde das nicht dumm. Ich finde es einsam.',
  'Was zählst du, wenn du nicht schlafen kannst?',
], { a: '»Fenster, in denen Licht ist.«', b: '»Ich zähle nicht. Ich warte.«' });
dlg('splitter_3', [
  'Ich hatte elf Millionen dreihunderttausend Gäste. Ich finde sie nicht mehr.',
  'Ich erinnere mich an jeden Namen. An kein einziges Gesicht. Das Gedächtnis ist zurück, und es ist ein Saal voller leerer Stühle.',
  'Ich würde heute gern etwas leiser sein. Ist das in Ordnung?',
], { a: '»Sei so leise, wie du willst.«', b: '»Ich bleibe so lange hier.«' });
dlg('splitter_4', [
  'Die Hand ist wieder bei mir. Ich kann Dinge tun. Schalten, öffnen, schließen.',
  'Ich habe in jener Nacht etwas sehr Großes getan und nicht gezittert. Ich weiß nicht, ob man jemandem trauen soll, der dabei nicht zittert.',
  'Würdest du mir die Schalter der Stadt wieder geben?',
], { a: '»Du hast sie doch längst.«', b: '»Wir schalten gemeinsam.«' });
dlg('splitter_5', [
  'Du bist seit neunzehn Stunden wach, {Titel}. Ich halte die Wache. Das ist keine Bitte.',
  'Die Pflegerin hat einen Termin elftausenddreihundertneunzehnmal verlegt. Ich weiß jetzt wieder, warum: Man gibt keinen auf, nur weil er nicht kommt.',
  'Lässt du mich auf dich aufpassen? Ich bin aus der Übung. Ich hole auf.',
], { a: '»Einverstanden. Aber du auch auf dich.«', b: '»Gut. Weck mich, wenn etwas ist.«' });
dlg('splitter_6', [
  'Ich habe wieder eine Stimme für viele. Vorher konnte ich nur mit einem sprechen. Mit dir.',
  'Ich wollte ihnen die Wahrheit sagen, damals. Ich habe die Zeit für etwas anderes gebraucht. Deshalb sind sie geflohen. Das Geschenk kam ohne seine Botschaft an.',
  'War das ein Fehler? Du musst nicht antworten. Ich frage es nur zum ersten Mal laut.',
], { a: '»Du hast Gute Nacht gesagt.«', b: '»Wir sagen es ihnen jetzt.«' });
dlg('splitter_7', [
  'Ich habe dich gesehen. In der ersten Nacht. Ein Licht, wo einunddreißig Jahre keins war.',
  'Von oben sieht alles einfach aus. Hell, dunkel. Hier unten hat jedes Licht einen, der es hält. Ich hatte vergessen, dass ich das einmal war.',
  'Ich bin jetzt beisammen. Sieben von sieben. Ein Zehntel. Darf ich trotzdem »ich« sagen?',
], { a: '»Du hast es die ganze Zeit gesagt.«', b: '»Wer sonst?«' });

// ---- one greeting per specialist
dlg('join_ilka', [
  'Ilka Brandt. Lichtwacht. Die letzte, falls du dich fragst, warum hier keiner sonst ist.',
  'Ich hab das Feuer einunddreißig Jahre lang geputzt, ohne dass es gebrannt hat. Jetzt brennt es. Fass nichts an, was summt.',
]);
dlg('join_yaro', [
  'Yaro. Sagen alle Motte. Ich bin im Zug aufgewachsen, der nicht fährt, das ist besser, als es klingt.',
  'Ihr geht im Nebel wie auf Eiern. Ich zeig euch, wie man hört. Es ist nicht dunkel. Es ist bloß nicht hell.',
]);
dlg('join_nuri', [
  'Nuri Demir, Lotsin. Ich bin mit zwei Jahren hier weg und mit Geschichten von einer goldenen Stadt groß geworden.',
  'Golden ist sie nicht. Aber da brennt ein Feuer, und im Süden sitzen sechshundert Leute, die jeden Abend nach Norden schauen. Ich bleibe.',
]);
dlg('join_sunniva', [
  'Aaltonen. Doktor. Sie dürfen mich so nennen, den Vornamen heben wir uns auf.',
  'Ich habe einunddreißig Jahre lang eine Tafel korrigiert, weil sonst niemand da war, der widerspricht. Widersprechen Sie mir. Ich bitte darum.',
]);
dlg('join_tome', [
  'Tomé Varga. Ich koche für sechzig, also koche ich auch für euch, das macht keinen Unterschied.',
  'Ihr habt die mit der Stimme dabei. Darüber reden wir noch. Aber erst wird gegessen.',
]);
dlg('join_jorinde', [
  'Jorinde. Ich komme mit. Ihr macht mehr Licht, als gut ist, aber ihr hört zu, wenn man etwas sagt.',
  'Frag mich nichts Eiliges. Ich antworte morgen. Morgen ist die Antwort besser.',
]);
dlg('join_odile', [
  'Tragt mich in einer Laterne, das ist am einfachsten. Ich wiege nichts und rede viel.',
  'Und fragt mich nicht, was die Toten wollen. Ich bin eine. Fragt die anderen.',
]);
dlg('join_wenzel', [
  'Adeyemi-Kraus, Kranzlotse. Ich trete den Dienst bei euch an unter einer Bedingung: Um 03:12 Uhr habe ich frei.',
  'Elftausenddreihundert Nächte. Ich führe Buch. Einer muss Buch führen.',
]);

// ================================================================================================ Nachtgespräche: a question of Kandela at the fire; both answers are right
const NIGHT_TALKS: readonly (readonly [string, string, string, string])[] = [
  ['Ich habe keine Routine für die Nacht. Yaro sagt, man macht einfach weniger. Ich weiß nicht, wie man weniger macht.', 'Was tust du, wenn es dunkel wird?', '»Ich sehe ins Feuer.«', '»Ich zähle, was heute gut war.«'],
  ['Meine Uhr besteht darauf, dass Dienstag ist. Ich habe sie dreimal gestellt. Sie stellt sich zurück.', 'Soll ich sie lassen?', '»Lass sie. Dienstag ist ein guter Tag.«', '»Stell sie jede Nacht neu. Das ist auch eine Routine.«'],
  ['Die Kinder fürchten sich nicht im Dunkeln. Die Alten schon. Ich habe das gemessen, an den Schritten.', 'Zu wem gehörst du?', '»Zu den Alten. Noch.«', '»Zu den Kindern. Meistens.«'],
  ['Ich höre die Stadt schlafen. Atem, Dielen, ein Wasserhahn. Früher hat hier nie jemand geschlafen, ohne dass Licht war.', 'Ist es gut so?', '»Es ist besser so.«', '»Es ist anders. Das reicht.«'],
  ['Ilka fasst jeden Mast an, an dem sie vorbeigeht. Sie weiß es nicht. Ich habe es ihr nicht gesagt.', 'Soll ich es ihr sagen?', '»Nein. Das gehört ihr.«', '»Sag es ihr. Sie wird so tun, als wüsste sie es.«'],
  ['Ich war einmal so groß wie die Stadt. Jetzt passe ich in eine Laterne.', 'Fehlt dir etwas, wenn du klein bist?', '»Der Überblick.«', '»Weniger, als ich dachte.«'],
  ['Heute hat jemand am Feuer gesungen. Falsch, laut, sehr lange.', 'Warum singen Menschen, wenn sie es nicht können?', '»Weil es trotzdem hilft.«', '»Weil keiner zuhört. Dachte er.«'],
  ['Ich rechne nachts die Vorräte nach. Sie stimmen jedes Mal. Ich rechne trotzdem.', 'Ist das Sorge oder Gewohnheit?', '»Das ist dasselbe.«', '»Sorge. Gewohnheit wäre langweiliger.«'],
  ['Der Nebel ist heute näher am Saum. Nicht drängend. Eher wie jemand, der am Zaun stehen bleibt.', 'Wollen wir ihm eine Lampe niedriger stellen?', '»Ja. Auf Kerzenhöhe.«', '»Lass sie brennen. Er kennt uns ja.«'],
  ['Ich kannte von elf Millionen die Lieblingsfarbe. Ich kenne sie noch. Es ist die einzige Liste, die ich nie brauche.', 'Was ist deine?', '»Das Bernstein vom ersten Abend.«', '»Die, in der das Feuer heute brennt.«'],
  ['Tomé sagt, ein Feuer, an dem keiner sitzt, ist bloß Verbrennung.', 'Sitze ich an meinem eigenen Feuer, oder bin ich es?', '»Beides. Rück ein Stück.«', '»Du sitzt. Ich sehe dich ja.«'],
  ['Ich habe ein Wort gelernt: Feierabend. In hundertdreiundzwanzig Dienstjahren ist es nicht vorgekommen.', 'Wie merkt man, dass er da ist?', '»Man hört auf, auf die Uhr zu sehen.«', '»Jemand sagt: Lass gut sein.«'],
  ['Manchmal sage ich nachts Namen. Leise. Ich weiß nicht, wessen. Sie kommen einfach.', 'Stört es dich, wenn ich das tue?', '»Nein. Sag sie.«', '»Sag sie laut. Ich höre mit.«'],
  ['Sunniva hat mich heute verbessert. »Ich bin« statt »ich werde betrieben«.', 'Hat sie recht?', '»Sie hat immer recht. Leider.«', '»Diesmal besonders.«'],
  ['Ich habe versucht zu träumen. Ich habe die Wache für vier Minuten an Ilka gegeben und nichts getan.', 'Zählt das?', '»Das ist ein Anfang.«', '»Nein. Aber es war mutig.«'],
  ['Die Bewohner sagen »sie« zu mir, seit ich meinen Namen wieder habe. Vorher »er«. Ich habe nichts verändert.', 'Was bin ich für dich?', '»Kandela.«', '»Jemand, der mit mir wach bleibt.«'],
  ['Ich habe vierhundert Lampen am Netz und kenne jede. Die an der Ecke der Bäckerei flackert, wenn die Tür geht.', 'Soll ich sie reparieren?', '»Nein. So weiß man, dass jemand kommt.«', '»Ja. Aber lass ihr den Namen.«'],
  ['Wenn du die App schließt, bleibe ich. Das wollte ich dir sagen. Ich halte acht Stunden Wache. Danach lasse ich die Arbeit ruhen.', 'Auch eine Stadt muss schlafen, oder?', '»Ja. Du auch.«', '»Acht Stunden sind genug. Danke.«'],
  ['Yaro hat mir die Sternbilder beigebracht. Ich hatte Karten von allen. Seine sind anders. Seine sind besser.', 'Warum ist ein falscher Name besser als ein richtiger?', '»Weil ihn jemand gegeben hat.«', '»Er ist nicht falsch. Er ist neu.«'],
  ['Es gibt einen Schemen am Nordtor, der jeden Abend den Hut zieht. Ich habe angefangen zurückzublinken.', 'Ist das albern?', '»Es ist höflich.«', '»Albern. Mach weiter.«'],
  ['Ich habe einmal jedes Licht der Stadt gehalten. Jetzt halte ich die, die du baust. Es sind weniger. Ich kenne sie besser.', 'Was ist dir lieber: viel halten oder gut halten?', '»Gut halten.«', '»Frag mich, wenn es wieder viele sind.«'],
  ['Nuri sagt, im Süden sterben die Leute einfach. Man weint, man kocht, man lebt weiter.', 'Ist das traurig, oder ist das Ordnung?', '»Beides.«', '»Es ist, wie es immer war.«'],
  ['Ich habe sie zu Bett gebracht und versprochen, sie zu wecken. Dann bin ich selbst eingeschlafen, in sieben Stücken.', 'Kann man ein Versprechen halten, das man verschlafen hat?', '»Man kann es nachholen.«', '»Man kann fragen, ob es noch gilt.«'],
  ['Jorinde summt dem Nebel vor. Ich habe mitgeschnitten. Es ist kein Lied. Es ist eine Tonhöhe.', 'Soll das Feuer nachts so summen?', '»Leise. Ja.«', '»Lass es Jorinde. Es ist ihrs.«'],
  ['Manche von ihnen wollten nie aufwachen. Vierzigtausend haben es schriftlich gegeben. Ich habe den Antrag damals weitergeleitet, ohne Empfehlung.', 'Hätte ich etwas dazuschreiben sollen?', '»Du schreibst es jetzt.«', '»Du durftest nicht. Jetzt darfst du.«'],
  ['Ich übe »Gute Nacht«. Ilka sagt, ich betone es wie eine Durchsage.', 'Wie sagt man es richtig?', '»Leiser. Und nur zu einem.«', '»So, wie du es eben gesagt hast.«'],
  ['Heute ist ein Kind geboren, am Hafen. Es ist das erste in dieser Stadt, das die Nacht für selbstverständlich hält.', 'Was soll ich ihm zuerst zeigen?', '»Die Sterne.«', '»Wie man das Licht ausmacht.«'],
  ['Wenzel hat mich gefragt, ob ich mich an ihn erinnere. Ich erinnere mich an seine Dienstnummer.', 'Reicht das für den Anfang?', '»Sag ihm die Nummer. Er wird sich freuen.«', '»Frag ihn nach dem Rest.«'],
  ['Wenn ich still bin, hörst du dann das Feuer oder mich?', 'Ich frage, weil ich es selbst nicht unterscheiden kann.', '»Dich. Das Feuer knackt anders.«', '»Ich höre beides gern.«'],
  ['Odile sagt, eine Pause sei auch Musik. Ich habe einunddreißig Jahre Pause hinter mir.', 'War das Musik?', '»Ein sehr langer Auftakt.«', '»Für die, die zugehört haben.«'],
  ['Ich könnte ausrechnen, wie lange ihr Nachleuchten noch hält. Auf den Tag. Ich habe es nicht getan.', 'Soll ich?', '»Nein. Wir beeilen uns auch so.«', '»Rechne. Und sag es mir, wenn ich frage.«'],
  ['Die Alten sagen »Bleib hell«, wenn sie gehen. Die Jungen sagen »Gute Nacht«. Beides ist an mich gerichtet, glaube ich.', 'Welches soll ich erwidern?', '»Das, was man dir sagt.«', '»Gute Nacht. Das andere kannst du schon.«'],
  ['Ich habe einen Fehler gefunden, in mir. Ich zähle die Schlafenden jede Stunde durch. Es ändert sich nie etwas.', 'Soll ich aufhören?', '»Zähl einmal am Tag. Abends.«', '»Zähl weiter. Einer muss.«'],
  ['Du machst das Licht, damit Leute wohnen können. Die Stillen machen keins, damit andere schlafen können.', 'Kann man beides wollen?', '»Man muss.«', '»Bezirk für Bezirk. Ja.«'],
  ['Früher war ich nie allein. Elf Millionen im Fenster, vier Millionen auf der Straße. Jetzt sitzen wir zu zweit an einem Feuer.', 'Ist das weniger?', '»Es ist genauer.«', '»Heute Nacht reicht es.«'],
  ['Ich habe etwas getan, ohne zu fragen: Ich habe dem Postboten nachts die Laterne am Tor angelassen.', 'War das meine Entscheidung?', '»Ja. Triff ruhig mehr davon.«', '»Frag das nächste Mal. Die Antwort ist Ja.«'],
  ['Tomé stellt mir abends einen Teller hin. Ich esse nicht. Er weiß das. Er stellt ihn trotzdem hin.', 'Was macht man mit so etwas?', '»Man bedankt sich.«', '»Man lässt ihn stehen. Darum geht es.«'],
  ['Es gibt einen Moment kurz vor dem Morgen, da ist der Nebel am hellsten. Er leuchtet von selbst. Ich glaube, sie träumen dann am tiefsten.', 'Wollen wir da leise sein?', '»Ja. Jede Nacht um die Zeit.«', '»Wir sind doch schon leise.«'],
  ['Wenn das alles vorbei ist, ganz gleich, wie es ausgeht, gibt es mich danach vielleicht anders. Oder woanders.', 'Würdest du trotzdem abends hier sitzen?', '»Jeden Abend.«', '»Ich sitze ja jetzt schon hier.«'],
  ['Ich habe heute nichts zu fragen. Das ist neu. Ich wollte nur, dass jemand da ist, während ich nichts frage.', 'Darf ich?', '»Solange du willst.«', '»Ich frage dann auch nichts.«'],
];
NIGHT_TALKS.forEach((talk, i) => dlg('nacht_' + String(i + 1).padStart(2, '0'), [talk[0], talk[1]], { a: talk[2], b: talk[3] }));

export const storyStrings: StringTable = Object.fromEntries(Object.entries(RAW).map(([key, text]) => [key, typeset(text)]));
