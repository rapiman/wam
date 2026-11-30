// LOS IDIOMAS DE LOS PLUGINS PROPIOS (2026-11-23, JP: «que cargue los idiomas»). Cada plugin trae
// sus textos en los diez idiomas de la interfaz de Pizarrita; no pasan por las traducciones del
// sitio. El castellano es la llave: el código escribe `t('Frecuencia')` y acá está cómo se dice.
//
// QUÉ IDIOMA: el de la página que aloja el plugin. En Pizarrita, `window.idioma` (ES, EN, PT…);
// en otro sitio, el `lang` de la página; si no, el del navegador. Se mira al armar la carátula y
// cada vez que alguien le pide al plugin sus parámetros: cambiado el idioma, la carátula nueva
// sale en el nuevo (la que está abierta sigue como estaba hasta volver a abrirla).
//
// Sin dependencias.

const IDIOMAS = ['EN', 'PT', 'FR', 'EU', 'RU', 'JA', 'KO', 'ZH', 'TH'];

// Por cada texto en castellano, en el orden de IDIOMAS.
const TEXTOS = {
  // --- los plugins
  Filtro: ['Filter', 'Filtro', 'Filtre', 'Iragazkia', 'Фильтр', 'フィルター', '필터', '滤波器', 'ฟิลเตอร์'],
  Chorus: ['Chorus', 'Chorus', 'Chorus', 'Chorus', 'Хорус', 'コーラス', '코러스', '合唱', 'คอรัส'],
  Flanger: ['Flanger', 'Flanger', 'Flanger', 'Flanger', 'Флэнджер', 'フランジャー', '플랜저', '镶边', 'แฟลนเจอร์'],
  Phaser: ['Phaser', 'Phaser', 'Phaser', 'Phaser', 'Фэйзер', 'フェイザー', '페이저', '移相', 'เฟสเซอร์'],
  Trémolo: ['Tremolo', 'Trêmolo', 'Trémolo', 'Tremoloa', 'Тремоло', 'トレモロ', '트레몰로', '颤音', 'เทรโมโล'],
  Ecualizador: ['Equalizer', 'Equalizador', 'Égaliseur', 'Ekualizadorea', 'Эквалайзер', 'イコライザー', '이퀄라이저', '均衡器', 'อีควอไลเซอร์'],
  Compresor: ['Compressor', 'Compressor', 'Compresseur', 'Konpresorea', 'Компрессор', 'コンプレッサー', '컴프레서', '压缩器', 'คอมเพรสเซอร์'],
  Limitador: ['Limiter', 'Limitador', 'Limiteur', 'Mugatzailea', 'Лимитер', 'リミッター', '리미터', '限制器', 'ลิมิตเตอร์'],

  // --- los presets de Wirwir (antes «Sampler») (2026-11-26)
  'Bajo de sierra': ['Saw bass', 'Baixo serra', 'Basse en dents de scie', 'Zerra-baxua', 'Пилообразный бас', 'ノコギリ波ベース', '톱니파 베이스', '锯齿波贝斯', 'เบสคลื่นฟันเลื่อย'],
  Cuerdas: ['Strings', 'Cordas', 'Cordes', 'Hariak', 'Струнные', 'ストリングス', '스트링', '弦乐', 'เครื่องสาย'],
  Órgano: ['Organ', 'Órgão', 'Orgue', 'Organoa', 'Орган', 'オルガン', '오르간', '风琴', 'ออร์แกน'],
  Punteo: ['Pluck', 'Dedilhado', 'Pincé', 'Punteatua', 'Щипок', 'プラック', '플럭', '拨弦', 'เสียงดีด'],
  'Solista cuadrado': ['Square lead', 'Solo quadrado', 'Lead carré', 'Bakarlari karratua', 'Квадратный лид', '矩形波リード', '사각파 리드', '方波主音', 'ลีดคลื่นสี่เหลี่ยม'],

  // --- la onda dibujada de Wirwir (2026-11-29)
  Dibujada: ['Drawn', 'Desenhada', 'Dessinée', 'Marraztua', 'Нарисованная', '手描き', '직접 그리기', '手绘', 'วาดเอง'],
  Armónicos: ['Harmonics', 'Harmônicos', 'Harmoniques', 'Harmonikoak', 'Гармоники', '倍音', '배음', '谐波', 'ฮาร์มอนิก'],
  'Partir de:': ['Start from:', 'Partir de:', 'Partir de :', 'Abiapuntua:', 'Начать с:', '元にする:', '시작 모양:', '起始形状:', 'เริ่มจาก:'],
  Saxo: ['Sax', 'Sax', 'Saxo', 'Saxoa', 'Саксофон', 'サックス', '색소폰', '萨克斯', 'แซ็กโซโฟน'],
  'Barrido sync': ['Sync sweep', 'Varredura sync', 'Balayage sync', 'Sync ekorketa', 'Синк-свип', 'シンクスイープ', '싱크 스윕', '同步扫频', 'ซิงก์สวีป'],
  Sync: ['Sync', 'Sync', 'Sync', 'Sync', 'Синхр.', 'シンク', '싱크', '同步', 'ซิงก์'],
  'Sync por la envolvente de altura': ['Sync by the pitch envelope', 'Sync pela envolvente de altura', 'Sync par l’enveloppe de hauteur', 'Sync tonu-inguratzailearen arabera', 'Синхр. от огибающей высоты', 'ピッチエンベロープによるシンク', '피치 엔벨로프에 따른 싱크', '由音高包络控制同步', 'ซิงก์ตามเอนเวโลปของระดับเสียง'],
  'Sync por altura': ['Sync by pitch', 'Sync por altura', 'Sync par hauteur', 'Sync tonuz', 'Синхр. высотой', 'ピッチでシンク', '피치로 싱크', '音高同步', 'ซิงก์ตามเสียง'],
  // --- la fila de ondas de Wirwir (2026-11-29)
  'Posición de la onda': ['Wave position', 'Posição da onda', 'Position de l’onde', 'Uhinaren posizioa', 'Позиция волны', '波形の位置', '파형 위치', '波形位置', 'ตำแหน่งคลื่น'],
  'Posición': ['Position', 'Posição', 'Position', 'Posizioa', 'Позиция', '位置', '위치', '位置', 'ตำแหน่ง'],
  'Posición de la onda por la envolvente de altura': ['Wave position by the pitch envelope', 'Posição da onda pela envolvente de altura', 'Position de l’onde par l’enveloppe de hauteur', 'Uhinaren posizioa tonu-inguratzailearen arabera', 'Позиция волны от огибающей высоты', 'ピッチエンベロープによる波形の位置', '피치 엔벨로프에 따른 파형 위치', '由音高包络控制波形位置', 'ตำแหน่งคลื่นตามเอนเวโลปของระดับเสียง'],
  'Posición por altura': ['Position by pitch', 'Posição por altura', 'Position par hauteur', 'Posizioa tonuz', 'Позиция высотой', 'ピッチで位置', '피치로 위치', '音高控制位置', 'ตำแหน่งตามเสียง'],
  'Ondas:': ['Waves:', 'Ondas:', 'Ondes :', 'Uhinak:', 'Волны:', '波形:', '파형:', '波形:', 'คลื่น:'],
  'Agregar una onda': ['Add a wave', 'Adicionar uma onda', 'Ajouter une onde', 'Gehitu uhin bat', 'Добавить волну', '波形を追加', '파형 추가', '添加波形', 'เพิ่มคลื่น'],
  'Quitar esta onda': ['Remove this wave', 'Tirar esta onda', 'Retirer cette onde', 'Kendu uhin hau', 'Убрать эту волну', 'この波形を削除', '이 파형 제거', '移除此波形', 'นำคลื่นนี้ออก'],
  'Con dos o más ondas, «Posición» pasa de una a otra mientras suena la nota': [
    'With two or more waves, “Position” moves from one to the next while the note sounds',
    'Com duas ou mais ondas, «Posição» passa de uma a outra enquanto a nota soa',
    'Avec deux ondes ou plus, « Position » passe de l’une à l’autre pendant que la note sonne',
    'Bi uhin edo gehiagorekin, «Posizioa» batetik bestera igarotzen da notak jotzen duen bitartean',
    'С двумя и более волнами «Позиция» переходит от одной к другой, пока звучит нота',
    '波形が2つ以上あると、「位置」で音が鳴っている間に波形から波形へ移ります',
    '파형이 둘 이상이면 «위치»가 음이 울리는 동안 한 파형에서 다음 파형으로 넘어갑니다',
    '有两个或更多波形时，“位置”会在音符发声时从一个过渡到另一个',
    'เมื่อมีคลื่นตั้งแต่สองคลื่นขึ้นไป «ตำแหน่ง» จะเลื่อนจากคลื่นหนึ่งไปอีกคลื่นขณะที่โน้ตดังอยู่',
  ],
  // --- el unísono de Wirwir (2026-11-29)
  Unísono: ['Unison', 'Uníssono', 'Unisson', 'Unisonoa', 'Унисон', 'ユニゾン', '유니즌', '齐奏', 'ยูนิซัน'],
  'Voces del unísono': ['Unison voices', 'Vozes do uníssono', 'Voix de l’unisson', 'Unisonoaren ahotsak', 'Голоса унисона', 'ユニゾンのボイス数', '유니즌 보이스', '齐奏声部', 'จำนวนเสียงยูนิซัน'],
  Voces: ['Voices', 'Vozes', 'Voix', 'Ahotsak', 'Голоса', 'ボイス', '보이스', '声部', 'เสียง'],
  'Apertura de afinación del unísono': ['Unison detune spread', 'Abertura de afinação do uníssono', 'Écart d’accord de l’unisson', 'Unisonoaren afinazio-zabalera', 'Разброс строя унисона', 'ユニゾンのデチューン幅', '유니즌 디튠 폭', '齐奏失谐宽度', 'ช่วงดีจูนของยูนิซัน'],
  Apertura: ['Spread', 'Abertura', 'Écart', 'Zabalera', 'Разброс', '幅', '폭', '宽度', 'ช่วง'],
  'Apertura estéreo del unísono': ['Unison stereo spread', 'Abertura estéreo do uníssono', 'Largeur stéréo de l’unisson', 'Unisonoaren estereo-zabalera', 'Стереоширина унисона', 'ユニゾンのステレオ幅', '유니즌 스테레오 폭', '齐奏立体声宽度', 'ความกว้างสเตอริโอของยูนิซัน'],
  Estéreo: ['Stereo', 'Estéreo', 'Stéréo', 'Estereoa', 'Стерео', 'ステレオ', '스테레오', '立体声', 'สเตอริโอ'],
  'Sierra ancha': ['Wide saw', 'Serra larga', 'Scie large', 'Zerra zabala', 'Широкая пила', 'ワイドソウ', '와이드 톱니파', '宽锯齿波', 'คลื่นฟันเลื่อยกว้าง'],
  // --- la matriz de Wirwir (2026-11-30)
  Matriz: ['Matrix', 'Matriz', 'Matrice', 'Matrizea', 'Матрица', 'マトリクス', '매트릭스', '矩阵', 'เมทริกซ์'],
  Ruta: ['Route', 'Rota', 'Route', 'Bidea', 'Маршрут', 'ルート', '경로', '路由', 'เส้นทาง'],
  fuente: ['source', 'fonte', 'source', 'iturria', 'источник', 'ソース', '소스', '源', 'แหล่ง'],
  destino: ['destination', 'destino', 'destination', 'helmuga', 'назначение', '行き先', '대상', '目标', 'ปลายทาง'],
  capa: ['layer', 'camada', 'couche', 'geruza', 'слой', 'レイヤー', '레이어', '层', 'เลเยอร์'],
  cantidad: ['amount', 'quantidade', 'quantité', 'kopurua', 'величина', '量', '양', '量', 'ปริมาณ'],
  Cantidad: ['Amount', 'Quantidade', 'Quantité', 'Kopurua', 'Величина', '量', '양', '量', 'ปริมาณ'],
  Todas: ['All', 'Todas', 'Toutes', 'Guztiak', 'Все', 'すべて', '모두', '全部', 'ทั้งหมด'],
  Ninguna: ['None', 'Nenhuma', 'Aucune', 'Bat ere ez', 'Нет', 'なし', '없음', '无', 'ไม่มี'],
  'Envolvente de volumen': ['Volume envelope', 'Envolvente de volume', 'Enveloppe de volume', 'Bolumen-inguratzailea', 'Огибающая громкости', '音量エンベロープ', '볼륨 엔벨로프', '音量包络', 'เอนเวโลประดับเสียง'],
  'Envolvente de filtro': ['Filter envelope', 'Envolvente do filtro', 'Enveloppe du filtre', 'Iragazki-inguratzailea', 'Огибающая фильтра', 'フィルターエンベロープ', '필터 엔벨로프', '滤波器包络', 'เอนเวโลปฟิลเตอร์'],
  'Envolvente de altura': ['Pitch envelope', 'Envolvente de altura', 'Enveloppe de hauteur', 'Tonu-inguratzailea', 'Огибающая высоты', 'ピッチエンベロープ', '피치 엔벨로프', '音高包络', 'เอนเวโลปของระดับเสียง'],
  'Azar por nota': ['Random per note', 'Aleatório por nota', 'Aléatoire par note', 'Ausazkoa notako', 'Случайное на ноту', 'ノートごとのランダム', '노트별 랜덤', '每音符随机', 'สุ่มต่อโน้ต'],
  'Rueda de modulación': ['Mod wheel', 'Roda de modulação', 'Molette de modulation', 'Modulazio-gurpila', 'Колесо модуляции', 'モジュレーションホイール', '모듈레이션 휠', '调制轮', 'วงล้อมอดูเลชัน'],
  Aftertouch: ['Aftertouch', 'Aftertouch', 'Aftertouch', 'Aftertouch-a', 'Афтертач', 'アフタータッチ', '애프터터치', '触后', 'อาฟเตอร์ทัช'],
  'Apertura del unísono': ['Unison spread', 'Abertura do uníssono', 'Écart de l’unisson', 'Unisonoaren zabalera', 'Разброс унисона', 'ユニゾンの幅', '유니즌 폭', '齐奏宽度', 'ช่วงยูนิซัน'],
  'Ancho de pulso': ['Pulse width', 'Largura de pulso', 'Largeur d’impulsion', 'Pultsu-zabalera', 'Ширина импульса', 'パルス幅', '펄스 폭', '脉冲宽度', 'ความกว้างพัลส์'],
  'Cada ruta lleva una fuente a un destino, en una capa o en las tres; la cantidad puede ser negativa': [
    'Each route sends a source to a destination, on one layer or all three; the amount can be negative',
    'Cada rota leva uma fonte a um destino, numa camada ou nas três; a quantidade pode ser negativa',
    'Chaque route envoie une source vers une destination, sur une couche ou les trois ; la quantité peut être négative',
    'Bide bakoitzak iturri bat helmuga batera eramaten du, geruza batean edo hiruretan; kopurua negatiboa izan daiteke',
    'Каждый маршрут направляет источник к назначению, на один слой или на все три; величина может быть отрицательной',
    '各ルートはソースを行き先へ送ります（1つのレイヤーか3つ全部）。量はマイナスにもできます',
    '각 경로는 소스를 대상으로 보냅니다(레이어 하나 또는 세 개 모두). 양은 음수도 됩니다',
    '每条路由把一个源送到一个目标，作用于一层或全部三层；量可以为负',
    'แต่ละเส้นทางส่งแหล่งไปยังปลายทาง ในเลเยอร์เดียวหรือทั้งสาม ปริมาณติดลบได้',
  ],
  'La velocidad de los vaivenes solo la mueven el otro vaivén, la rueda y el aftertouch del canal': [
    'LFO speed is only moved by the other LFO, the mod wheel and channel aftertouch',
    'A velocidade dos LFOs só é movida pelo outro LFO, pela roda e pelo aftertouch do canal',
    'La vitesse des LFO n’est modulée que par l’autre LFO, la molette et l’aftertouch du canal',
    'LFOen abiadura beste LFOak, gurpilak eta kanaleko aftertouch-ak bakarrik mugitzen dute',
    'Скорость LFO меняют только другой LFO, колесо и афтертач канала',
    'LFOの速さを動かせるのは、もう一方のLFO、ホイール、チャンネルのアフタータッチだけです',
    'LFO 속도는 다른 LFO, 휠, 채널 애프터터치만 움직입니다',
    'LFO 速度只受另一个 LFO、调制轮和通道触后控制',
    'ความเร็วของ LFO ปรับได้เฉพาะจาก LFO อีกตัว วงล้อ และอาฟเตอร์ทัชของแชนเนล',
  ],
  // --- el filtro Morph de Wirwir (2026-11-30)
  Morph: ['Morph', 'Morph', 'Morph', 'Morph', 'Морфинг', 'モーフ', '모프', '变形', 'มอร์ฟ'],
  'Cubo del filtro': ['Filter cube', 'Cubo do filtro', 'Cube du filtre', 'Iragazkiaren kuboa', 'Куб фильтра', 'フィルターのキューブ', '필터 큐브', '滤波器立方', 'คิวบ์ของฟิลเตอร์'],
  Cubo: ['Cube', 'Cubo', 'Cube', 'Kuboa', 'Куб', 'キューブ', '큐브', '立方', 'คิวบ์'],
  'Morph del filtro': ['Filter morph', 'Morph do filtro', 'Morph du filtre', 'Iragazkiaren morph-a', 'Морфинг фильтра', 'フィルターのモーフ', '필터 모프', '滤波器变形', 'มอร์ฟของฟิลเตอร์'],
  'Transformación del filtro': ['Filter transform', 'Transformação do filtro', 'Transformation du filtre', 'Iragazkiaren eraldaketa', 'Трансформация фильтра', 'フィルターのトランスフォーム', '필터 변형', '滤波器变换', 'การแปลงของฟิลเตอร์'],
  Transformación: ['Transform', 'Transformação', 'Transformation', 'Eraldaketa', 'Трансформация', 'トランスフォーム', '변형', '变换', 'การแปลง'],
  Vocales: ['Vowels', 'Vogais', 'Voyelles', 'Bokalak', 'Гласные', '母音', '모음', '元音', 'สระ'],
  'Bajos a banda': ['Low to band', 'Graves a banda', 'Graves vers bande', 'Baxuak bandara', 'Низкие в полосу', 'ローからバンドへ', '로우에서 밴드로', '低通到带通', 'จากโลว์เป็นแบนด์'],
  Peine: ['Comb', 'Pente', 'Peigne', 'Orrazia', 'Гребёнка', 'コーム', '콤', '梳状', 'หวี'],
  Fase: ['Phase', 'Fase', 'Phase', 'Fasea', 'Фаза', 'フェーズ', '위상', '相位', 'เฟส'],
  Metal: ['Metal', 'Metal', 'Métal', 'Metala', 'Металл', 'メタル', '금속', '金属', 'โลหะ'],
  Teléfono: ['Telephone', 'Telefone', 'Téléphone', 'Telefonoa', 'Телефон', '電話', '전화', '电话', 'โทรศัพท์'],
  'Sierra que habla': ['Talking saw', 'Serra que fala', 'Scie qui parle', 'Hitz egiten duen zerra', 'Говорящая пила', 'しゃべるノコギリ波', '말하는 톱니파', '会说话的锯齿波', 'คลื่นฟันเลื่อยพูดได้'],
  Vocal: ['Vowel', 'Vogal', 'Voyelle', 'Bokala', 'Гласная', '母音', '모음', '元音', 'สระ'],
  // --- las macros de Wirwir (2026-11-30)
  Macros: ['Macros', 'Macros', 'Macros', 'Makroak', 'Макросы', 'マクロ', '매크로', '宏', 'มาโคร'],
  'Macro 1': ['Macro 1', 'Macro 1', 'Macro 1', '1. makroa', 'Макрос 1', 'マクロ1', '매크로 1', '宏 1', 'มาโคร 1'],
  'Macro 2': ['Macro 2', 'Macro 2', 'Macro 2', '2. makroa', 'Макрос 2', 'マクロ2', '매크로 2', '宏 2', 'มาโคร 2'],
  'Macro 3': ['Macro 3', 'Macro 3', 'Macro 3', '3. makroa', 'Макрос 3', 'マクロ3', '매크로 3', '宏 3', 'มาโคร 3'],
  'Macro 4': ['Macro 4', 'Macro 4', 'Macro 4', '4. makroa', 'Макрос 4', 'マクロ4', '매크로 4', '宏 4', 'มาโคร 4'],
  Brillo: ['Brightness', 'Brilho', 'Brillance', 'Distira', 'Яркость', 'ブライトネス', '밝기', '亮度', 'ความสว่าง'],
  'Las macros no mueven nada solas: se eligen como fuente en las rutas, y una misma macro puede ir a varias': [
    'Macros move nothing on their own: choose them as a source in the routes, and one macro can feed several',
    'As macros não movem nada sozinhas: escolhem-se como fonte nas rotas, e uma mesma macro pode ir a várias',
    'Les macros ne bougent rien seules : on les choisit comme source dans les routes, et une même macro peut aller à plusieurs',
    'Makroek ez dute ezer mugitzen bakarrik: bideetan iturri gisa aukeratzen dira, eta makro bera hainbatetara joan daiteke',
    'Макросы сами ничего не двигают: их выбирают источником в маршрутах, и один макрос может идти в несколько',
    'マクロ単独では何も動きません。ルートのソースとして選び、1つのマクロを複数のルートに使えます',
    '매크로는 혼자서는 아무것도 움직이지 않습니다. 경로의 소스로 고르며, 매크로 하나를 여러 경로에 쓸 수 있습니다',
    '宏本身不控制任何东西：在路由中把它选作源，一个宏可以接到多条路由',
    'มาโครไม่ขยับอะไรด้วยตัวเอง เลือกใช้เป็นแหล่งในเส้นทาง และมาโครเดียวส่งไปได้หลายเส้นทาง',
  ],
  'Pulso vivo': ['Living pulse', 'Pulso vivo', 'Pouls vivant', 'Pultsu bizia', 'Живой импульс', 'リビングパルス', '살아있는 펄스', '活脉冲', 'พัลส์มีชีวิต'],
  'Paseo de ondas': ['Wave walk', 'Passeio de ondas', 'Balade d’ondes', 'Uhin-ibilaldia', 'Прогулка по волнам', 'ウェーブウォーク', '웨이브 워크', '波形漫步', 'เดินคลื่น'],
  Guata: ['Belly', 'Barriga', 'Bedaine', 'Sabela', 'Пузо', 'おなか', '배', '肚子', 'พุง'],
  'Arrastrar las barras: cuánto suena cada armónico · dibujar sobre la onda: su forma': [
    'Drag the bars: how loud each harmonic is · draw on the wave: its shape',
    'Arrastar as barras: quanto soa cada harmônico · desenhar sobre a onda: sua forma',
    'Glisser les barres : le niveau de chaque harmonique · dessiner sur l’onde : sa forme',
    'Arrastatu barrak: harmoniko bakoitzaren maila · marraztu uhinaren gainean: haren forma',
    'Тяните столбики: громкость каждой гармоники · рисуйте по волне: её форма',
    'バーをドラッグ: 各倍音の大きさ · 波形の上に描く: 波の形',
    '막대를 끌기: 각 배음의 크기 · 파형 위에 그리기: 파형의 모양',
    '拖动柱条：每个谐波的强度 · 在波形上绘制：波形的形状',
    'ลากแท่ง: ความดังของแต่ละฮาร์มอนิก · วาดบนคลื่น: รูปร่างของคลื่น',
  ],
  Preset: ['Preset', 'Predefinição', 'Préréglage', 'Aurrezarpena', 'Пресет', 'プリセット', '프리셋', '预设', 'พรีเซ็ต'],
  'Nombre del preset': ['Preset name', 'Nome da predefinição', 'Nom du préréglage', 'Aurrezarpenaren izena', 'Имя пресета', 'プリセット名', '프리셋 이름', '预设名称', 'ชื่อพรีเซ็ต'],
  'De fábrica': ['Factory', 'De fábrica', 'D’usine', 'Fabrikakoak', 'Заводские', 'ファクトリー', '기본 제공', '出厂', 'จากโรงงาน'],
  Borrar: ['Delete', 'Apagar', 'Supprimer', 'Ezabatu', 'Удалить', '削除', '삭제', '删除', 'ลบ'],
  'Bajar archivo': ['Download file', 'Baixar arquivo', 'Télécharger le fichier', 'Deskargatu fitxategia', 'Скачать файл', 'ファイルをダウンロード', '파일 내려받기', '下载文件', 'ดาวน์โหลดไฟล์'],
  'Subir archivo': ['Upload file', 'Enviar arquivo', 'Importer un fichier', 'Igo fitxategia', 'Загрузить файл', 'ファイルを読み込む', '파일 올리기', '上传文件', 'อัปโหลดไฟล์'],
  'En la caja': ['In the drum machine', 'Na caixa de ritmos', 'Dans la boîte à rythmes', 'Kutxan', 'В драм-машине', 'リズムボックス内', '드럼 머신에', '在鼓机里', 'ในกล่องจังหวะ'],
  'Guardar en la caja': ['Save in the drum machine', 'Salvar na caixa', 'Enregistrer dans la boîte', 'Gorde kutxan', 'Сохранить в драм-машине', 'リズムボックスに保存', '드럼 머신에 저장', '存到鼓机', 'บันทึกในกล่องจังหวะ'],
  'Guardado en la caja': ['Saved in the drum machine', 'Salvo na caixa', 'Enregistré dans la boîte', 'Kutxan gordeta', 'Сохранено в драм-машине', 'リズムボックスに保存しました', '드럼 머신에 저장됨', '已存到鼓机', 'บันทึกในกล่องจังหวะแล้ว'],
  'No se pudo guardar en la caja': ['Could not save in the drum machine', 'Não foi possível salvar na caixa', 'Impossible d’enregistrer dans la boîte', 'Ezin izan da kutxan gorde', 'Не удалось сохранить в драм-машине', 'リズムボックスに保存できませんでした', '드럼 머신에 저장하지 못했습니다', '无法存到鼓机', 'บันทึกในกล่องจังหวะไม่ได้'],
  'Falta el nombre del preset': ['The preset needs a name', 'Falta o nome da predefinição', 'Il manque le nom du préréglage', 'Aurrezarpenaren izena falta da', 'Нужно имя пресета', 'プリセット名がありません', '프리셋 이름이 없습니다', '缺少预设名称', 'ยังไม่มีชื่อพรีเซ็ต'],
  'Ese archivo no es un preset de Wirwir': ['That file is not a Wirwir preset', 'Esse arquivo não é uma predefinição do Wirwir', 'Ce fichier n’est pas un préréglage de Wirwir', 'Fitxategi hori ez da Wirwirren aurrezarpen bat', 'Этот файл не пресет Wirwir', 'このファイルはWirwirのプリセットではありません', '이 파일은 Wirwir 프리셋이 아닙니다', '该文件不是 Wirwir 预设', 'ไฟล์นี้ไม่ใช่พรีเซ็ตของ Wirwir'],
  // --- las ondas guardadas (2026-11-29)
  Onda: ['Wave', 'Onda', 'Onde', 'Uhina', 'Волна', '波形', '파형', '波形', 'คลื่น'],
  'Nombre de la onda': ['Wave name', 'Nome da onda', 'Nom de l’onde', 'Uhinaren izena', 'Имя волны', '波形名', '파형 이름', '波形名称', 'ชื่อคลื่น'],
  'Falta el nombre de la onda': ['The wave needs a name', 'Falta o nome da onda', 'Il manque le nom de l’onde', 'Uhinaren izena falta da', 'Нужно имя волны', '波形名がありません', '파형 이름이 없습니다', '缺少波形名称', 'ยังไม่มีชื่อคลื่น'],
  'Ese archivo no es una onda de Wirwir': ['That file is not a Wirwir wave', 'Esse arquivo não é uma onda do Wirwir', 'Ce fichier n’est pas une onde de Wirwir', 'Fitxategi hori ez da Wirwirren uhin bat', 'Этот файл не волна Wirwir', 'このファイルはWirwirの波形ではありません', '이 파일은 Wirwir 파형이 아닙니다', '该文件不是 Wirwir 波形', 'ไฟล์นี้ไม่ใช่คลื่นของ Wirwir'],
  'Los audios abiertos desde el computador no quedan en el preset': ['Audio opened from the computer is not kept in the preset', 'Os áudios abertos do computador não ficam na predefinição', 'Les sons ouverts depuis l’ordinateur ne restent pas dans le préréglage', 'Ordenagailutik irekitako audioak ez dira aurrezarpenean gelditzen', 'Аудио, открытое с компьютера, не сохраняется в пресете', 'コンピューターから開いた音声はプリセットに残りません', '컴퓨터에서 연 오디오는 프리셋에 남지 않습니다', '从电脑打开的音频不会保存在预设中', 'เสียงที่เปิดจากคอมพิวเตอร์จะไม่ถูกเก็บในพรีเซ็ต'],

  // --- los parámetros
  Tipo: ['Type', 'Tipo', 'Type', 'Mota', 'Тип', 'タイプ', '유형', '类型', 'ประเภท'],
  Frecuencia: ['Frequency', 'Frequência', 'Fréquence', 'Maiztasuna', 'Частота', '周波数', '주파수', '频率', 'ความถี่'],
  Resonancia: ['Resonance', 'Ressonância', 'Résonance', 'Erresonantzia', 'Резонанс', 'レゾナンス', '레조넌스', '共振', 'เรโซแนนซ์'],
  Pendiente: ['Slope', 'Inclinação', 'Pente', 'Malda', 'Крутизна', 'スロープ', '기울기', '斜率', 'ความชัน'],
  Velocidad: ['Rate', 'Velocidade', 'Vitesse', 'Abiadura', 'Скорость', '速さ', '속도', '速度', 'ความเร็ว'],
  Vaivén: ['Sweep', 'Oscilação', 'Balayage', 'Kulunka', 'Качание', '揺れ幅', '흔들림', '摆动', 'การแกว่ง'],
  Mezcla: ['Mix', 'Mistura', 'Mélange', 'Nahasketa', 'Смесь', 'ミックス', '믹스', '混合', 'มิกซ์'],
  Retardo: ['Delay', 'Atraso', 'Retard', 'Atzerapena', 'Задержка', 'ディレイ', '딜레이', '延迟', 'ดีเลย์'],
  Realimentación: ['Feedback', 'Realimentação', 'Réinjection', 'Atzeraelikadura', 'Обратная связь', 'フィードバック', '피드백', '反馈', 'ฟีดแบ็ก'],
  Ancho: ['Width', 'Largura', 'Largeur', 'Zabalera', 'Ширина', '幅', '폭', '宽度', 'ความกว้าง'],
  Centro: ['Center', 'Centro', 'Centre', 'Erdigunea', 'Центр', '中心', '중심', '中心', 'จุดกลาง'],
  Etapas: ['Stages', 'Estágios', 'Étages', 'Etapak', 'Ступени', '段数', '단계', '级数', 'จำนวนขั้น'],
  Profundidad: ['Depth', 'Profundidade', 'Profondeur', 'Sakonera', 'Глубина', '深さ', '깊이', '深度', 'ความลึก'],
  Forma: ['Shape', 'Forma', 'Forme', 'Forma', 'Форма', '波形', '파형', '波形', 'รูปคลื่น'],
  'Entre orejas': ['Between ears', 'Entre ouvidos', 'Entre les oreilles', 'Belarrien artean', 'Между ушами', '左右の位相', '좌우 위상', '左右相位', 'ระหว่างหูซ้ายขวา'],
  Umbral: ['Threshold', 'Limiar', 'Seuil', 'Atalasea', 'Порог', 'スレッショルド', '스레숄드', '阈值', 'เทรชโฮลด์'],
  Razón: ['Ratio', 'Razão', 'Ratio', 'Erlazioa', 'Соотношение', 'レシオ', '비율', '比率', 'อัตราส่วน'],
  Ataque: ['Attack', 'Ataque', 'Attaque', 'Erasoa', 'Атака', 'アタック', '어택', '启动', 'แอทแทค'],
  Relajación: ['Release', 'Liberação', 'Relâchement', 'Askatzea', 'Восстановление', 'リリース', '릴리스', '释放', 'รีลีส'],
  Rodilla: ['Knee', 'Joelho', 'Genou', 'Belauna', 'Колено', 'ニー', '니', '拐点', 'นี'],
  Ganancia: ['Gain', 'Ganho', 'Gain', 'Irabazia', 'Усиление', 'ゲイン', '게인', '增益', 'เกน'],
  Techo: ['Ceiling', 'Teto', 'Plafond', 'Sabaia', 'Потолок', 'シーリング', '실링', '上限', 'เพดาน'],
  Salida: ['Output', 'Saída', 'Sortie', 'Irteera', 'Выход', '出力', '출력', '输出', 'เอาต์พุต'],
  Encendida: ['On', 'Ligada', 'Activée', 'Piztuta', 'Включена', 'オン', '켜짐', '开启', 'เปิด'],
  'Tipo de banda': ['Band type', 'Tipo de banda', 'Type de bande', 'Banda mota', 'Тип полосы', 'バンドの種類', '밴드 유형', '频段类型', 'ประเภทแบนด์'],
  'Pendiente del corte': ['Cut slope', 'Inclinação do corte', 'Pente de coupure', 'Ebakiaren malda', 'Крутизна среза', 'カットのスロープ', '컷 기울기', '切除斜率', 'ความชันของการตัด'],
  Banda: ['Band', 'Banda', 'Bande', 'Banda', 'Полоса', 'バンド', '밴드', '频段', 'แบนด์'],
  tipo: ['type', 'tipo', 'type', 'mota', 'тип', '種類', '유형', '类型', 'ประเภท'],
  frecuencia: ['frequency', 'frequência', 'fréquence', 'maiztasuna', 'частота', '周波数', '주파수', '频率', 'ความถี่'],
  ganancia: ['gain', 'ganho', 'gain', 'irabazia', 'усиление', 'ゲイン', '게인', '增益', 'เกน'],
  'pendiente del corte': ['cut slope', 'inclinação do corte', 'pente de coupure', 'ebakiaren malda', 'крутизна среза', 'カットのスロープ', '컷 기울기', '切除斜率', 'ความชันของการตัด'],

  // --- las opciones
  'Pasa bajos': ['Low pass', 'Passa-baixas', 'Passe-bas', 'Behe-pasakoa', 'Нижних частот', 'ローパス', '로우패스', '低通', 'โลว์พาส'],
  'Pasa altos': ['High pass', 'Passa-altas', 'Passe-haut', 'Goi-pasakoa', 'Верхних частот', 'ハイパス', '하이패스', '高通', 'ไฮพาส'],
  'Pasa banda': ['Band pass', 'Passa-banda', 'Passe-bande', 'Banda-pasakoa', 'Полосовой', 'バンドパス', '밴드패스', '带通', 'แบนด์พาส'],
  Muesca: ['Notch', 'Rejeita-banda', 'Coupe-bande', 'Koska', 'Режекторный', 'ノッチ', '노치', '陷波', 'น็อตช์'],
  Campana: ['Bell', 'Sino', 'Cloche', 'Kanpaia', 'Колокол', 'ベル', '벨', '钟形', 'ระฆัง'],
  'Repisa baja': ['Low shelf', 'Prateleira baixa', 'Plateau grave', 'Apal baxua', 'Полка НЧ', 'ローシェルフ', '로우 셸프', '低架', 'โลว์เชลฟ์'],
  'Repisa alta': ['High shelf', 'Prateleira alta', 'Plateau aigu', 'Apal altua', 'Полка ВЧ', 'ハイシェルフ', '하이 셸프', '高架', 'ไฮเชลฟ์'],
  'Corte bajo': ['Low cut', 'Corte baixo', 'Coupe-bas', 'Behe-ebakia', 'Срез НЧ', 'ローカット', '로우 컷', '低切', 'โลว์คัต'],
  'Corte alto': ['High cut', 'Corte alto', 'Coupe-haut', 'Goi-ebakia', 'Срез ВЧ', 'ハイカット', '하이 컷', '高切', 'ไฮคัต'],
  Seno: ['Sine', 'Senoide', 'Sinus', 'Sinua', 'Синус', 'サイン', '사인', '正弦', 'ไซน์'],
  Triángulo: ['Triangle', 'Triângulo', 'Triangle', 'Triangelua', 'Треугольник', '三角', '삼각', '三角', 'สามเหลี่ยม'],
  Cuadrada: ['Square', 'Quadrada', 'Carré', 'Karratua', 'Прямоугольная', '矩形', '사각', '方波', 'สี่เหลี่ยม'],

  // --- Wirwir (antes «Sampler»)
  Volumen: ['Volume', 'Volume', 'Volume', 'Bolumena', 'Громкость', '音量', '볼륨', '音量', 'ระดับเสียง'],
  Paneo: ['Pan', 'Pan', 'Panoramique', 'Panoramikoa', 'Панорама', 'パン', '팬', '声像', 'แพน'],
  Afinación: ['Tuning', 'Afinação', 'Accord', 'Afinazioa', 'Настройка', 'チューニング', '튜닝', '调音', 'การจูน'],
  Decaimiento: ['Decay', 'Decaimento', 'Déclin', 'Gainbehera', 'Спад', 'ディケイ', '디케이', '衰减', 'ดีเคย์'],
  Sostenido: ['Sustain', 'Sustentação', 'Maintien', 'Iraupena', 'Поддержка', 'サステイン', '서스테인', '延音', 'ซัสเทน'],
  Soltado: ['Release', 'Liberação', 'Relâchement', 'Askatzea', 'Затухание', 'リリース', '릴리스', '释放', 'รีลีส'],
  Sensibilidad: ['Velocity', 'Sensibilidade', 'Sensibilité', 'Sentikortasuna', 'Чувствительность', 'ベロシティ感度', '벨로시티 감도', '力度灵敏度', 'ความไวต่อแรงกด'],
  Desde: ['From', 'De', 'De', 'Hemendik', 'От', '下限', '시작', '从', 'จาก'],
  Hasta: ['To', 'Até', 'À', 'Hona', 'До', '上限', '끝', '到', 'ถึง'],
  Raíz: ['Root', 'Raiz', 'Fondamentale', 'Erroa', 'Корень', 'ルート', '루트', '根音', 'โน้ตราก'],
  'Golpe (batería)': ['One-shot (drums)', 'Disparo (bateria)', 'Coup (batterie)', 'Kolpea (bateria)', 'Удар (ударные)', 'ワンショット（ドラム）', '원샷 (드럼)', '单次触发（鼓）', 'วันช็อต (กลอง)'],
  Piano: ['Piano', 'Piano', 'Piano', 'Pianoa', 'Фортепиано', 'ピアノ', '피아노', '钢琴', 'เปียโน'],
  Batería: ['Drums', 'Bateria', 'Batterie', 'Bateria', 'Ударные', 'ドラム', '드럼', '鼓', 'กลอง'],
  'Nueva zona de piano': ['New piano zone', 'Nova zona de piano', 'Nouvelle zone de piano', 'Piano-eremu berria', 'Новая зона фортепиано', '新しいピアノゾーン', '새 피아노 존', '新建钢琴区域', 'โซนเปียโนใหม่'],
  'Nueva zona de batería': ['New drum zone', 'Nova zona de bateria', 'Nouvelle zone de batterie', 'Bateria-eremu berria', 'Новая зона ударных', '新しいドラムゾーン', '새 드럼 존', '新建鼓区域', 'โซนกลองใหม่'],
  General: ['General', 'Geral', 'Général', 'Orokorra', 'Общее', '全般', '일반', '常规', 'ทั่วไป'],
  Color: ['Color', 'Cor', 'Couleur', 'Kolorea', 'Окраска', 'カラー', '컬러', '音色', 'สีสัน'],
  'Vaivén 1': ['LFO 1', 'LFO 1', 'LFO 1', 'LFO 1', 'LFO 1', 'LFO 1', 'LFO 1', 'LFO 1', 'LFO 1'],
  'Vaivén 2': ['LFO 2', 'LFO 2', 'LFO 2', 'LFO 2', 'LFO 2', 'LFO 2', 'LFO 2', 'LFO 2', 'LFO 2'],
  Corte: ['Cutoff', 'Corte', 'Coupure', 'Ebaketa', 'Срез', 'カットオフ', '컷오프', '截止', 'คัตออฟ'],
  Envolvente: ['Envelope', 'Envelope', 'Enveloppe', 'Inguratzailea', 'Огибающая', 'エンベロープ', '엔벌로프', '包络', 'เอนเวโลป'],
  'Envolvente del filtro': ['Filter envelope', 'Envelope do filtro', 'Enveloppe du filtre', 'Iragazkiaren inguratzailea', 'Огибающая фильтра', 'フィルターエンベロープ', '필터 엔벌로프', '滤波器包络', 'เอนเวโลปของฟิลเตอร์'],
  'Ataque del filtro': ['Filter attack', 'Ataque do filtro', 'Attaque du filtre', 'Iragazkiaren erasoa', 'Атака фильтра', 'フィルターのアタック', '필터 어택', '滤波器起音', 'แอทแทคของฟิลเตอร์'],
  Caída: ['Decay', 'Queda', 'Chute', 'Jaitsiera', 'Спад', 'ディケイ', '디케이', '衰减', 'ดีเคย์'],
  'Caída del filtro': ['Filter decay', 'Queda do filtro', 'Chute du filtre', 'Iragazkiaren jaitsiera', 'Спад фильтра', 'フィルターのディケイ', '필터 디케이', '滤波器衰减', 'ดีเคย์ของฟิลเตอร์'],
  Distorsión: ['Distortion', 'Distorção', 'Distorsion', 'Distortsioa', 'Искажение', 'ディストーション', '디스토션', '失真', 'ดิสทอร์ชัน'],
  'Mezcla de la distorsión': ['Distortion mix', 'Mistura da distorção', 'Mélange de la distorsion', 'Distortsioaren nahasketa', 'Микс искажения', 'ディストーションのミックス', '디스토션 믹스', '失真混合', 'มิกซ์ของดิสทอร์ชัน'],
  Ruido: ['Noise', 'Ruído', 'Bruit', 'Zarata', 'Шум', 'ノイズ', '노이즈', '噪声', 'นอยส์'],
  Desafinado: ['Detune', 'Desafinação', 'Désaccord', 'Desafinazioa', 'Расстройка', 'デチューン', '디튠', '失谐', 'ดีจูน'],
  Sub: ['Sub', 'Sub', 'Sub', 'Sub', 'Саб', 'サブ', '서브', '副振荡器', 'ซับ'],
  Octava: ['Octave', 'Oitava', 'Octave', 'Zortzidun', 'Октава', 'オクターブ', '옥타브', '八度', 'อ็อกเทฟ'],
  'Octava del sub': ['Sub octave', 'Oitava do sub', 'Octave du sub', 'Subaren zortziduna', 'Октава саба', 'サブのオクターブ', '서브 옥타브', '副振荡器八度', 'อ็อกเทฟของซับ'],
  'Forma del sub': ['Sub shape', 'Forma do sub', 'Forme du sub', 'Subaren forma', 'Форма саба', 'サブの波形', '서브 파형', '副振荡器波形', 'รูปคลื่นของซับ'],
  Apagado: ['Off', 'Desligado', 'Éteint', 'Itzalita', 'Выкл.', 'オフ', '끔', '关闭', 'ปิด'],
  Sierra: ['Saw', 'Serra', 'Scie', 'Zerra', 'Пила', 'ノコギリ', '톱니', '锯齿', 'ฟันเลื่อย'],
  Azar: ['Random', 'Aleatório', 'Aléatoire', 'Ausazkoa', 'Случайно', 'ランダム', '랜덤', '随机', 'สุ่ม'],
  Altura: ['Pitch', 'Altura', 'Hauteur', 'Altuera', 'Высота', 'ピッチ', '피치', '音高', 'ระดับเสียง'],
  Destino: ['Target', 'Destino', 'Cible', 'Helburua', 'Цель', '送り先', '대상', '目标', 'ปลายทาง'],
  'Forma del vaivén 1': ['LFO 1 shape', 'Forma do LFO 1', 'Forme du LFO 1', 'LFO 1aren forma', 'Форма LFO 1', 'LFO 1の波形', 'LFO 1 파형', 'LFO 1 波形', 'รูปคลื่นของ LFO 1'],
  'Forma del vaivén 2': ['LFO 2 shape', 'Forma do LFO 2', 'Forme du LFO 2', 'LFO 2aren forma', 'Форма LFO 2', 'LFO 2の波形', 'LFO 2 파형', 'LFO 2 波形', 'รูปคลื่นของ LFO 2'],
  'Velocidad del vaivén 1': ['LFO 1 rate', 'Velocidade do LFO 1', 'Vitesse du LFO 1', 'LFO 1aren abiadura', 'Скорость LFO 1', 'LFO 1の速さ', 'LFO 1 속도', 'LFO 1 速率', 'ความเร็วของ LFO 1'],
  'Velocidad del vaivén 2': ['LFO 2 rate', 'Velocidade do LFO 2', 'Vitesse du LFO 2', 'LFO 2aren abiadura', 'Скорость LFO 2', 'LFO 2の速さ', 'LFO 2 속도', 'LFO 2 速率', 'ความเร็วของ LFO 2'],
  'Profundidad del vaivén 1': ['LFO 1 depth', 'Profundidade do LFO 1', 'Profondeur du LFO 1', 'LFO 1aren sakonera', 'Глубина LFO 1', 'LFO 1の深さ', 'LFO 1 깊이', 'LFO 1 深度', 'ความลึกของ LFO 1'],
  'Profundidad del vaivén 2': ['LFO 2 depth', 'Profundidade do LFO 2', 'Profondeur du LFO 2', 'LFO 2aren sakonera', 'Глубина LFO 2', 'LFO 2の深さ', 'LFO 2 깊이', 'LFO 2 深度', 'ความลึกของ LFO 2'],
  'Destino del vaivén 1': ['LFO 1 target', 'Destino do LFO 1', 'Cible du LFO 1', 'LFO 1aren helburua', 'Цель LFO 1', 'LFO 1の送り先', 'LFO 1 대상', 'LFO 1 目标', 'ปลายทางของ LFO 1'],
  'Destino del vaivén 2': ['LFO 2 target', 'Destino do LFO 2', 'Cible du LFO 2', 'LFO 2aren helburua', 'Цель LFO 2', 'LFO 2の送り先', 'LFO 2 대상', 'LFO 2 目标', 'ปลายทางของ LFO 2'],
  'Estirar al tempo': ['Stretch to tempo', 'Esticar ao tempo', 'Étirer au tempo', 'Tempora luzatu', 'Растянуть под темп', 'テンポに合わせて伸縮', '템포에 맞춰 늘이기', '按速度伸缩', 'ยืดตามจังหวะ'],
  'Sin estirar': ['No stretch', 'Sem esticar', 'Sans étirer', 'Luzatu gabe', 'Без растяжения', '伸縮なし', '늘이지 않음', '不伸缩', 'ไม่ยืด'],
  Tiempos: ['Beats', 'Tempos', 'Temps', 'Taupadak', 'Доли', '拍', '박', '拍', 'จังหวะ'],
  Fuente: ['Source', 'Fonte', 'Source', 'Iturria', 'Источник', 'ソース', '소스', '来源', 'แหล่งเสียง'],
  Audio: ['Audio', 'Áudio', 'Audio', 'Audioa', 'Аудио', 'オーディオ', '오디오', '音频', 'เสียง'],
  Oscilador: ['Oscillator', 'Oscilador', 'Oscillateur', 'Osziladorea', 'Осциллятор', 'オシレーター', '오실레이터', '振荡器', 'ออสซิลเลเตอร์'],
  Milisegundos: ['Milliseconds', 'Milissegundos', 'Millisecondes', 'Milisegundoak', 'Миллисекунды', 'ミリ秒', '밀리초', '毫秒', 'มิลลิวินาที'],
  'Desde Pizarrita': ['From Pizarrita', 'Do Pizarrita', 'Depuis Pizarrita', 'Pizarritatik', 'Из Pizarrita', 'Pizarritaから', 'Pizarrita에서', '从 Pizarrita', 'จาก Pizarrita'],
  Moldear: ['Shape', 'Moldar', 'Façonner', 'Moldatu', 'Формирование', '音作り', '음색 다듬기', '塑造', 'ปรับแต่งเสียง'],
  'Intensidad de la nota': ['Velocity', 'Intensidade da nota', 'Vélocité', 'Notaren indarra', 'Сила нажатия', 'ベロシティ', '벨로시티', '力度', 'ความแรงของโน้ต'],
  Tecla: ['Key', 'Tecla', 'Touche', 'Tekla', 'Клавиша', 'キー', '건반', '琴键', 'คีย์'],
  Tiempo: ['Time', 'Tempo', 'Temps', 'Denbora', 'Время', 'タイム', '타임', '时间', 'เวลา'],
  Nivel: ['Level', 'Nível', 'Niveau', 'Maila', 'Уровень', 'レベル', '레벨', '电平', 'ระดับ'],
  'Retardo de entrada': ['Start delay', 'Atraso de entrada', 'Retard de départ', 'Hasierako atzerapena', 'Задержка начала', 'スタート・ディレイ', '시작 지연', '起始延迟', 'หน่วงเวลาเริ่มต้น'],
  'Nivel de ataque': ['Attack level', 'Nível de ataque', 'Niveau d’attaque', 'Eraso-maila', 'Уровень атаки', 'アタック・レベル', '어택 레벨', '起音电平', 'ระดับแอทแทค'],
  Quiebre: ['Break point', 'Ponto de quebra', 'Point de rupture', 'Haustura-puntua', 'Точка перегиба', 'ブレイク・ポイント', '브레이크 포인트', '断点', 'จุดหักเห'],
  Intensidad: ['Intensity', 'Intensidade', 'Intensité', 'Intentsitatea', 'Интенсивность', 'インテンシティ', '강도', '强度', 'ความเข้ม'],
  'Nivel inicial': ['Start level', 'Nível inicial', 'Niveau initial', 'Hasierako maila', 'Начальный уровень', 'スタート・レベル', '시작 레벨', '起始电平', 'ระดับเริ่มต้น'],
  'Nivel final': ['Release level', 'Nível final', 'Niveau final', 'Amaierako maila', 'Конечный уровень', 'リリース・レベル', '릴리스 레벨', '释放电平', 'ระดับสุดท้าย'],
  'Ataque del volumen': ['Amp attack', 'Ataque do volume', 'Attaque du volume', 'Bolumenaren erasoa', 'Атака громкости', 'アンプのアタック', '앰프 어택', '音量起音', 'แอทแทคของระดับเสียง'],
  'Nivel de ataque del volumen': ['Amp attack level', 'Nível de ataque do volume', 'Niveau d’attaque du volume', 'Bolumenaren eraso-maila', 'Уровень атаки громкости', 'アンプのアタック・レベル', '앰프 어택 레벨', '音量起音电平', 'ระดับแอทแทคของระดับเสียง'],
  'Decaimiento del volumen': ['Amp decay', 'Decaimento do volume', 'Déclin du volume', 'Bolumenaren beherakada', 'Спад громкости', 'アンプのディケイ', '앰프 디케이', '音量衰减', 'ดีเคย์ของระดับเสียง'],
  'Quiebre del volumen': ['Amp break point', 'Ponto de quebra do volume', 'Point de rupture du volume', 'Bolumenaren haustura-puntua', 'Точка перегиба громкости', 'アンプのブレイク・ポイント', '앰프 브레이크 포인트', '音量断点', 'จุดหักเหของระดับเสียง'],
  'Pendiente del volumen': ['Amp slope', 'Inclinação do volume', 'Pente du volume', 'Bolumenaren malda', 'Наклон громкости', 'アンプのスロープ', '앰프 슬로프', '音量斜率', 'สโลปของระดับเสียง'],
  'Sostenido del volumen': ['Amp sustain', 'Sustentação do volume', 'Maintien du volume', 'Bolumenaren iraupena', 'Сустейн громкости', 'アンプのサステイン', '앰프 서스테인', '音量延音', 'ซัสเทนของระดับเสียง'],
  'Soltado del volumen': ['Amp release', 'Liberação do volume', 'Relâchement du volume', 'Bolumenaren askatzea', 'Затухание громкости', 'アンプのリリース', '앰프 릴리스', '音量释放', 'รีลีสของระดับเสียง'],
  'Sensibilidad del volumen': ['Amp velocity', 'Sensibilidade do volume', 'Vélocité du volume', 'Bolumenaren sentikortasuna', 'Чувствительность громкости', 'アンプのベロシティ', '앰프 벨로시티', '音量力度', 'ความไวของระดับเสียง'],
  'Tiempos del volumen por intensidad': ['Amp EG time by velocity', 'Tempos do volume pela intensidade', 'Temps du volume selon la vélocité', 'Bolumenaren denborak indarraren arabera', 'Время громкости от силы нажатия', 'アンプEGタイム(ベロシティ)', '벨로시티에 따른 앰프 EG 타임', '力度控制音量包络时间', 'เวลาเอนเวโลปเสียงตามความแรง'],
  'Tiempos del volumen por tecla': ['Amp EG time by key', 'Tempos do volume pela tecla', 'Temps du volume selon la touche', 'Bolumenaren denborak teklaren arabera', 'Время громкости от клавиши', 'アンプEGタイム(キー)', '건반에 따른 앰프 EG 타임', '琴键控制音量包络时间', 'เวลาเอนเวโลปเสียงตามคีย์'],
  'Tipo de filtro': ['Filter type', 'Tipo de filtro', 'Type de filtre', 'Iragazki mota', 'Тип фильтра', 'フィルター・タイプ', '필터 타입', '滤波器类型', 'ชนิดฟิลเตอร์'],
  'Intensidad del filtro': ['Filter EG intensity', 'Intensidade do filtro', 'Intensité du filtre', 'Iragazkiaren intentsitatea', 'Глубина огибающей фильтра', 'フィルターEGインテンシティ', '필터 EG 강도', '滤波器包络强度', 'ความเข้มเอนเวโลปฟิลเตอร์'],
  'Nivel inicial del filtro': ['Filter start level', 'Nível inicial do filtro', 'Niveau initial du filtre', 'Iragazkiaren hasierako maila', 'Начальный уровень фильтра', 'フィルターのスタート・レベル', '필터 시작 레벨', '滤波器起始电平', 'ระดับเริ่มต้นของฟิลเตอร์'],
  'Nivel de ataque del filtro': ['Filter attack level', 'Nível de ataque do filtro', 'Niveau d’attaque du filtre', 'Iragazkiaren eraso-maila', 'Уровень атаки фильтра', 'フィルターのアタック・レベル', '필터 어택 레벨', '滤波器起音电平', 'ระดับแอทแทคของฟิลเตอร์'],
  'Decaimiento del filtro': ['Filter decay', 'Decaimento do filtro', 'Déclin du filtre', 'Iragazkiaren beherakada', 'Спад фильтра', 'フィルターのディケイ', '필터 디케이', '滤波器衰减', 'ดีเคย์ของฟิลเตอร์'],
  'Quiebre del filtro': ['Filter break point', 'Ponto de quebra do filtro', 'Point de rupture du filtre', 'Iragazkiaren haustura-puntua', 'Точка перегиба фильтра', 'フィルターのブレイク・ポイント', '필터 브레이크 포인트', '滤波器断点', 'จุดหักเหของฟิลเตอร์'],
  'Pendiente del filtro': ['Filter slope', 'Inclinação do filtro', 'Pente du filtre', 'Iragazkiaren malda', 'Наклон фильтра', 'フィルターのスロープ', '필터 슬로프', '滤波器斜率', 'สโลปของฟิลเตอร์'],
  'Sostenido del filtro': ['Filter sustain', 'Sustentação do filtro', 'Maintien du filtre', 'Iragazkiaren iraupena', 'Сустейн фильтра', 'フィルターのサステイン', '필터 서스테인', '滤波器延音', 'ซัสเทนของฟิลเตอร์'],
  'Soltado del filtro': ['Filter release', 'Liberação do filtro', 'Relâchement du filtre', 'Iragazkiaren askatzea', 'Затухание фильтра', 'フィルターのリリース', '필터 릴리스', '滤波器释放', 'รีลีสของฟิลเตอร์'],
  'Nivel final del filtro': ['Filter release level', 'Nível final do filtro', 'Niveau final du filtre', 'Iragazkiaren amaierako maila', 'Конечный уровень фильтра', 'フィルターのリリース・レベル', '필터 릴리스 레벨', '滤波器释放电平', 'ระดับสุดท้ายของฟิลเตอร์'],
  'Intensidad del filtro por intensidad': ['Filter EG intensity by velocity', 'Intensidade do filtro pela intensidade', 'Intensité du filtre selon la vélocité', 'Iragazkiaren intentsitatea indarraren arabera', 'Глубина фильтра от силы нажатия', 'フィルターEGインテンシティ(ベロシティ)', '벨로시티에 따른 필터 EG 강도', '力度控制滤波器包络强度', 'ความเข้มฟิลเตอร์ตามความแรง'],
  'Tiempos del filtro por intensidad': ['Filter EG time by velocity', 'Tempos do filtro pela intensidade', 'Temps du filtre selon la vélocité', 'Iragazkiaren denborak indarraren arabera', 'Время фильтра от силы нажатия', 'フィルターEGタイム(ベロシティ)', '벨로시티에 따른 필터 EG 타임', '力度控制滤波器包络时间', 'เวลาเอนเวโลปฟิลเตอร์ตามความแรง'],
  'Corte por tecla': ['Cutoff key tracking', 'Corte pela tecla', 'Coupure selon la touche', 'Ebaketa teklaren arabera', 'Срез от клавиши', 'カットオフ・キートラック', '컷오프 키 트래킹', '截止频率键盘跟随', 'คัตออฟตามคีย์'],
  'Tiempos del filtro por tecla': ['Filter EG time by key', 'Tempos do filtro pela tecla', 'Temps du filtre selon la touche', 'Iragazkiaren denborak teklaren arabera', 'Время фильтра от клавиши', 'フィルターEGタイム(キー)', '건반에 따른 필터 EG 타임', '琴键控制滤波器包络时间', 'เวลาเอนเวโลปฟิลเตอร์ตามคีย์'],
  'Intensidad de la altura': ['Pitch EG intensity', 'Intensidade da altura', 'Intensité de la hauteur', 'Altueraren intentsitatea', 'Глубина огибающей высоты', 'ピッチEGインテンシティ', '피치 EG 강도', '音高包络强度', 'ความเข้มเอนเวโลประดับเสียง'],
  'Nivel inicial de la altura': ['Pitch start level', 'Nível inicial da altura', 'Niveau initial de la hauteur', 'Altueraren hasierako maila', 'Начальный уровень высоты', 'ピッチのスタート・レベル', '피치 시작 레벨', '音高起始电平', 'ระดับเริ่มต้นของระดับเสียง'],
  'Ataque de la altura': ['Pitch attack', 'Ataque da altura', 'Attaque de la hauteur', 'Altueraren erasoa', 'Атака высоты', 'ピッチのアタック', '피치 어택', '音高起音', 'แอทแทคของระดับเสียง (พิทช์)'],
  'Nivel de ataque de la altura': ['Pitch attack level', 'Nível de ataque da altura', 'Niveau d’attaque de la hauteur', 'Altueraren eraso-maila', 'Уровень атаки высоты', 'ピッチのアタック・レベル', '피치 어택 레벨', '音高起音电平', 'ระดับแอทแทคของพิทช์'],
  'Decaimiento de la altura': ['Pitch decay', 'Decaimento da altura', 'Déclin de la hauteur', 'Altueraren beherakada', 'Спад высоты', 'ピッチのディケイ', '피치 디케이', '音高衰减', 'ดีเคย์ของพิทช์'],
  'Soltado de la altura': ['Pitch release', 'Liberação da altura', 'Relâchement de la hauteur', 'Altueraren askatzea', 'Затухание высоты', 'ピッチのリリース', '피치 릴리스', '音高释放', 'รีลีสของพิทช์'],
  'Nivel final de la altura': ['Pitch release level', 'Nível final da altura', 'Niveau final de la hauteur', 'Altueraren amaierako maila', 'Конечный уровень высоты', 'ピッチのリリース・レベル', '피치 릴리스 레벨', '音高释放电平', 'ระดับสุดท้ายของพิทช์'],
  'Intensidad de la altura por intensidad': ['Pitch EG intensity by velocity', 'Intensidade da altura pela intensidade', 'Intensité de la hauteur selon la vélocité', 'Altueraren intentsitatea indarraren arabera', 'Глубина высоты от силы нажатия', 'ピッチEGインテンシティ(ベロシティ)', '벨로시티에 따른 피치 EG 강도', '力度控制音高包络强度', 'ความเข้มพิทช์ตามความแรง'],
  'Tiempos de la altura por intensidad': ['Pitch EG time by velocity', 'Tempos da altura pela intensidade', 'Temps de la hauteur selon la vélocité', 'Altueraren denborak indarraren arabera', 'Время высоты от силы нажатия', 'ピッチEGタイム(ベロシティ)', '벨로시티에 따른 피치 EG 타임', '力度控制音高包络时间', 'เวลาเอนเวโลปพิทช์ตามความแรง'],
  'Ataque general': ['Global attack', 'Ataque geral', 'Attaque générale', 'Eraso orokorra', 'Общая атака', '全体アタック', '전체 어택', '总起音', 'แอทแทครวม'],
  'Decaimiento general': ['Global decay', 'Decaimento geral', 'Déclin général', 'Beherakada orokorra', 'Общий спад', '全体ディケイ', '전체 디케이', '总衰减', 'ดีเคย์รวม'],
  'Soltado general': ['Global release', 'Liberação geral', 'Relâchement général', 'Askatze orokorra', 'Общее затухание', '全体リリース', '전체 릴리스', '总释放', 'รีลีสรวม'],
  'Intensidad en los tiempos del volumen': ['Velocity on amp EG times', 'Intensidade nos tempos do volume', 'Vélocité sur les temps du volume', 'Indarra bolumenaren denboretan', 'Сила нажатия на время громкости', 'アンプEGタイムへのベロシティ', '앰프 EG 타임에 대한 벨로시티', '力度对音量包络时间', 'ความแรงต่อเวลาเอนเวโลปเสียง'],
  'Tecla en los tiempos del volumen': ['Key on amp EG times', 'Tecla nos tempos do volume', 'Touche sur les temps du volume', 'Tekla bolumenaren denboretan', 'Клавиша на время громкости', 'アンプEGタイムへのキー', '앰프 EG 타임에 대한 건반', '琴键对音量包络时间', 'คีย์ต่อเวลาเอนเวโลปเสียง'],
  'Intensidad en los tiempos del filtro': ['Velocity on filter EG times', 'Intensidade nos tempos do filtro', 'Vélocité sur les temps du filtre', 'Indarra iragazkiaren denboretan', 'Сила нажатия на время фильтра', 'フィルターEGタイムへのベロシティ', '필터 EG 타임에 대한 벨로시티', '力度对滤波器包络时间', 'ความแรงต่อเวลาเอนเวโลปฟิลเตอร์'],
  'Tecla en los tiempos del filtro': ['Key on filter EG times', 'Tecla nos tempos do filtro', 'Touche sur les temps du filtre', 'Tekla iragazkiaren denboretan', 'Клавиша на время фильтра', 'フィルターEGタイムへのキー', '필터 EG 타임에 대한 건반', '琴键对滤波器包络时间', 'คีย์ต่อเวลาเอนเวโลปฟิลเตอร์'],
  A: ['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A'],
  D: ['D', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'],
  S: ['S', 'S', 'S', 'S', 'S', 'S', 'S', 'S', 'S'],
  R: ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'],
  x: ['x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x'],
  Inicio: ['Start', 'Início', 'Début', 'Hasiera', 'Начало', 'スタート', '시작', '起始', 'เริ่มต้น'],
  Cima: ['Peak', 'Pico', 'Sommet', 'Gailurra', 'Пик', 'ピーク', '피크', '峰值', 'จุดสูงสุด'],
  Final: ['End', 'Final', 'Fin', 'Amaiera', 'Конец', 'エンド', '끝', '结束', 'สุดท้าย'],
  'Fácil': ['Easy', 'Fácil', 'Facile', 'Erraza', 'Просто', 'イージー', '간편', '简易', 'ง่าย'],
  Control: ['Control', 'Controle', 'Contrôle', 'Kontrola', 'Управление', 'コントロール', '컨트롤', '控制', 'ควบคุม'],
  Efectos: ['Effects', 'Efeitos', 'Effets', 'Efektuak', 'Эффекты', 'エフェクト', '이펙트', '效果', 'เอฟเฟกต์'],
  'Realce de armónicos': ['Harmonic enhancer', 'Realce de harmônicos', 'Rehausseur d’harmoniques', 'Harmonikoen indartzailea', 'Усилитель гармоник', 'ハーモニック・エンハンサー', '하모닉 인핸서', '谐波增强', 'ตัวเสริมฮาร์มอนิก'],
  Resonador: ['Resonator', 'Ressonador', 'Résonateur', 'Erresonadorea', 'Резонатор', 'レゾネーター', '레조네이터', '共鸣器', 'ตัวสั่นพ้อง'],
  Cuerpo: ['Body', 'Corpo', 'Corps', 'Gorputza', 'Корпус', 'ボディ', '바디', '琴体', 'บอดี้'],
  'Índice del realce': ['Enhancer index', 'Índice do realce', 'Indice du rehausseur', 'Indartzailearen indizea', 'Индекс усилителя', 'エンハンサーのインデックス', '인핸서 인덱스', '增强指数', 'ดัชนีของตัวเสริม'],
  'Razón del realce': ['Enhancer ratio', 'Razão do realce', 'Rapport du rehausseur', 'Indartzailearen arrazoia', 'Соотношение усилителя', 'エンハンサーのレシオ', '인핸서 비율', '增强比率', 'อัตราส่วนของตัวเสริม'],
  'Realimentación del resonador': ['Resonator feedback', 'Realimentação do ressonador', 'Réinjection du résonateur', 'Erresonadorearen atzeraelikadura', 'Обратная связь резонатора', 'レゾネーターのフィードバック', '레조네이터 피드백', '共鸣器反馈', 'ฟีดแบ็กของตัวสั่นพ้อง'],
  'Razón del resonador': ['Resonator ratio', 'Razão do ressonador', 'Rapport du résonateur', 'Erresonadorearen arrazoia', 'Соотношение резонатора', 'レゾネーターのレシオ', '레조네이터 비율', '共鸣器比率', 'อัตราส่วนของตัวสั่นพ้อง'],
  'Tamaño del cuerpo': ['Body size', 'Tamanho do corpo', 'Taille du corps', 'Gorputzaren tamaina', 'Размер корпуса', 'ボディのサイズ', '바디 크기', '琴体大小', 'ขนาดบอดี้'],
  'Tipo de cuerpo': ['Body type', 'Tipo de corpo', 'Type de corps', 'Gorputz mota', 'Тип корпуса', 'ボディのタイプ', '바디 타입', '琴体类型', 'ชนิดบอดี้'],
  Largo: ['Length', 'Comprimento', 'Longueur', 'Luzera', 'Длина', '長さ', '길이', '长度', 'ความยาว'],
  Realce: ['Enhance', 'Realce', 'Rehausse', 'Indartzea', 'Усиление', 'エンハンス', '강조', '增强', 'การเสริม'],
  'Índice': ['Index', 'Índice', 'Indice', 'Indizea', 'Индекс', 'インデックス', '인덱스', '指数', 'ดัชนี'],
  'Tamaño': ['Size', 'Tamanho', 'Taille', 'Tamaina', 'Размер', 'サイズ', '크기', '大小', 'ขนาด'],
  Madera: ['Wood', 'Madeira', 'Bois', 'Egurra', 'Дерево', '木', '나무', '木', 'ไม้'],
  Caja: ['Box', 'Caixa', 'Caisse', 'Kutxa', 'Ящик', 'ボックス', '상자', '箱', 'กล่อง'],
  Tajadas: ['Slices', 'Fatias', 'Tranches', 'Xerrak', 'Нарезка', 'スライス', '슬라이스', '切片', 'สไลซ์'],
  'Nueva zona de tajadas': ['New slice zone', 'Nova zona de fatias', 'Nouvelle zone de tranches', 'Xerra-eremu berria', 'Новая зона нарезки', '新しいスライスゾーン', '새 슬라이스 존', '新建切片区域', 'โซนสไลซ์ใหม่'],
  Detectar: ['Detect', 'Detectar', 'Détecter', 'Detektatu', 'Найти', '検出', '감지', '检测', 'ตรวจหา'],
  'Detectar los golpes': ['Detect the hits', 'Detectar os golpes', 'Détecter les attaques', 'Detektatu kolpeak', 'Найти удары', 'アタックを検出', '타격 감지', '检测敲击', 'ตรวจหาจังหวะกระทบ'],
  Partes: ['Parts', 'Partes', 'Parties', 'Zatiak', 'Части', '分割数', '분할 수', '份数', 'จำนวนส่วน'],
  'Partes iguales': ['Equal parts', 'Partes iguais', 'Parts égales', 'Zati berdinak', 'Равные части', '均等に分割', '균등 분할', '等分', 'แบ่งเท่า ๆ กัน'],
  'Clic: oír la tajada · doble clic: agregar o quitar un corte': ['Click: hear the slice · double-click: add or remove a cut', 'Clique: ouvir a fatia · duplo clique: adicionar ou tirar um corte', 'Clic : écouter la tranche · double clic : ajouter ou retirer une coupe', 'Klik: entzun xerra · klik bikoitza: gehitu edo kendu ebaki bat', 'Щелчок: прослушать фрагмент · двойной щелчок: добавить или убрать разрез', 'クリック: スライスを試聴 · ダブルクリック: カットを追加・削除', '클릭: 슬라이스 듣기 · 더블 클릭: 자르기 추가 또는 제거', '单击：试听切片 · 双击：添加或删除切点', 'คลิก: ฟังสไลซ์ · ดับเบิลคลิก: เพิ่มหรือลบจุดตัด'],
  'Borrar zona': ['Delete zone', 'Apagar zona', 'Supprimer la zone', 'Ezabatu eremua', 'Удалить зону', 'ゾーンを削除', '존 삭제', '删除区域', 'ลบโซน'],
  Zona: ['Zone', 'Zona', 'Zone', 'Eremua', 'Зона', 'ゾーン', '존', '区域', 'โซน'],
  Zonas: ['Zones', 'Zonas', 'Zones', 'Eremuak', 'Зоны', 'ゾーン', '존', '区域', 'โซน'],
  Capa: ['Layer', 'Camada', 'Couche', 'Geruza', 'Слой', 'レイヤー', '레이어', '层', 'เลเยอร์'],
  'Abrir archivo': ['Open file', 'Abrir arquivo', 'Ouvrir un fichier', 'Ireki fitxategia', 'Открыть файл', 'ファイルを開く', '파일 열기', '打开文件', 'เปิดไฟล์'],
  'Quitar capa': ['Remove layer', 'Tirar camada', 'Retirer la couche', 'Kendu geruza', 'Убрать слой', 'レイヤーを削除', '레이어 제거', '移除层', 'นำเลเยอร์ออก'],
  'Dirección web del audio': ['Web address of the audio', 'Endereço web do áudio', 'Adresse web de l’audio', 'Audioaren web helbidea', 'Веб-адрес аудио', '音声のウェブアドレス', '오디오 웹 주소', '音频的网址', 'ที่อยู่เว็บของเสียง'],
  Cargar: ['Load', 'Carregar', 'Charger', 'Kargatu', 'Загрузить', '読み込む', '불러오기', '加载', 'โหลด'],
  Loop: ['Loop', 'Loop', 'Boucle', 'Begizta', 'Петля', 'ループ', '루프', '循环', 'ลูป'],
  Entrada: ['Start', 'Entrada', 'Entrée', 'Sarrera', 'Вход', 'アタック部', '시작부', '起始段', 'ช่วงต้น'],
  Release: ['Release', 'Release', 'Relâchement', 'Askatzea', 'Затухание', 'リリース部', '릴리스부', '释放段', 'ช่วงปล่อย'],
  'Con la altura de la nota:': ['Follows the note pitch:', 'Com a altura da nota:', 'Suit la hauteur de la note :', 'Notaren altuerarekin:', 'С высотой ноты:', 'ノートの音程に追従:', '노트 음높이 따름:', '跟随音高：', 'ตามระดับเสียงของโน้ต:'],
  'Clic en el teclado: elegir la zona · arrastrar las marcas: dónde parte, el loop y el fin': [
    'Click the keyboard: choose the zone · drag the markers: start, loop and end',
    'Clique no teclado: escolher a zona · arrastar as marcas: início, loop e fim',
    'Clic sur le clavier : choisir la zone · glisser les repères : début, boucle et fin',
    'Klik teklatuan: aukeratu eremua · arrastatu markak: hasiera, begizta eta amaiera',
    'Щелчок по клавиатуре: выбрать зону · перетаскивать метки: начало, петля и конец',
    '鍵盤をクリック: ゾーンを選択 · マーカーをドラッグ: 開始・ループ・終了',
    '건반 클릭: 존 선택 · 마커 드래그: 시작, 루프, 끝',
    '单击键盘：选择区域 · 拖动标记：起点、循环和终点',
    'คลิกคีย์บอร์ด: เลือกโซน · ลากเครื่องหมาย: จุดเริ่ม ลูป และจุดจบ',
  ],
  'Sin zonas: crear una de piano o de batería': ['No zones: create a piano or drum zone', 'Sem zonas: criar uma de piano ou de bateria', 'Aucune zone : en créer une de piano ou de batterie', 'Eremurik ez: sortu piano- edo bateria-eremu bat', 'Нет зон: создайте зону фортепиано или ударных', 'ゾーンなし: ピアノかドラムのゾーンを作成', '존 없음: 피아노 또는 드럼 존을 만드세요', '没有区域：创建一个钢琴或鼓区域', 'ไม่มีโซน: สร้างโซนเปียโนหรือกลอง'],
  'Sin audio: abrir un archivo o pegar una dirección': ['No audio: open a file or paste an address', 'Sem áudio: abrir um arquivo ou colar um endereço', 'Pas d’audio : ouvrir un fichier ou coller une adresse', 'Audiorik ez: ireki fitxategi bat edo itsatsi helbide bat', 'Нет аудио: откройте файл или вставьте адрес', '音声なし: ファイルを開くかアドレスを貼り付け', '오디오 없음: 파일을 열거나 주소를 붙여넣으세요', '没有音频：打开文件或粘贴地址', 'ไม่มีเสียง: เปิดไฟล์หรือวางที่อยู่'],
  'no se pudo abrir': ['could not be opened', 'não foi possível abrir', 'impossible d’ouvrir', 'ezin izan da ireki', 'не удалось открыть', '開けませんでした', '열 수 없음', '无法打开', 'เปิดไม่ได้'],
  'bajando…': ['downloading…', 'baixando…', 'téléchargement…', 'deskargatzen…', 'загрузка…', 'ダウンロード中…', '내려받는 중…', '下载中…', 'กำลังดาวน์โหลด…'],
  'no queda guardado': ['not saved', 'não fica salvo', 'non enregistré', 'ez da gordetzen', 'не сохраняется', '保存されません', '저장되지 않음', '不会保存', 'ไม่ได้บันทึก'],

  // --- las ayudas
  'Doble clic: banda nueva o apagarla · arrastrar: mover · rueda: Q': [
    'Double-click: new band or turn it off · drag: move · wheel: Q',
    'Duplo clique: banda nova ou desligá-la · arrastar: mover · roda: Q',
    'Double-clic : nouvelle bande ou l’éteindre · glisser : déplacer · molette : Q',
    'Klik bikoitza: banda berria edo itzali · arrastatu: mugitu · gurpila: Q',
    'Двойной щелчок: новая полоса или выключить · перетащить: сдвинуть · колесо: Q',
    'ダブルクリック: バンド追加またはオフ · ドラッグ: 移動 · ホイール: Q',
    '더블클릭: 새 밴드 또는 끄기 · 드래그: 이동 · 휠: Q',
    '双击：新建频段或关闭 · 拖动：移动 · 滚轮：Q',
    'ดับเบิลคลิก: เพิ่มแบนด์หรือปิด · ลาก: ย้าย · ล้อเมาส์: Q',
  ],

  // --- los gráficos
  'cómo está': ['before', 'como está', 'avant', 'aurretik', 'до', '処理前', '처리 전', '处理前', 'ก่อน'],
  'cómo queda': ['after', 'como fica', 'après', 'ondoren', 'после', '処理後', '처리 후', '处理后', 'หลัง'],
  'cómo queda (izquierda)': ['after (left)', 'como fica (esquerda)', 'après (gauche)', 'ondoren (ezkerra)', 'после (левый)', '処理後（左）', '처리 후 (왼쪽)', '处理后（左）', 'หลัง (ซ้าย)'],
  derecha: ['right', 'direita', 'droite', 'eskuina', 'правый', '右', '오른쪽', '右', 'ขวา'],
  reducción: ['reduction', 'redução', 'réduction', 'murrizketa', 'снижение', 'リダクション', '리덕션', '衰减', 'การลดทอน'],
  Reducción: ['Reduction', 'Redução', 'Réduction', 'Murrizketa', 'Снижение', 'リダクション', '리덕션', '衰减', 'การลดทอน'],
  'la onda del volumen (sin sonido todavía)': [
    'the volume wave (no sound yet)',
    'a onda do volume (ainda sem som)',
    'l’onde du volume (pas encore de son)',
    'bolumenaren uhina (oraindik soinurik gabe)',
    'волна громкости (звука пока нет)',
    '音量の波形（まだ音なし）',
    '볼륨 파형 (아직 소리 없음)',
    '音量波形（尚无声音）',
    'คลื่นระดับเสียง (ยังไม่มีเสียง)',
  ],
  'la onda del volumen de cada oreja (sin sonido todavía)': [
    'the volume wave of each ear (no sound yet)',
    'a onda do volume de cada ouvido (ainda sem som)',
    'l’onde du volume de chaque oreille (pas encore de son)',
    'belarri bakoitzeko bolumenaren uhina (oraindik soinurik gabe)',
    'волна громкости для каждого уха (звука пока нет)',
    '左右それぞれの音量の波形（まだ音なし）',
    '각 귀의 볼륨 파형 (아직 소리 없음)',
    '每只耳朵的音量波形（尚无声音）',
    'คลื่นระดับเสียงของแต่ละหู (ยังไม่มีเสียง)',
  ],
};

// El idioma de la página, como código de Pizarrita (ES, EN, PT…). Lo que no está, castellano.
export function idioma() {
  try {
    const w = typeof window !== 'undefined' ? window : null;
    const crudo = (w && w.idioma) || (typeof document !== 'undefined' && document.documentElement.lang) || (typeof navigator !== 'undefined' && navigator.language) || 'es';
    const c = String(crudo).slice(0, 2).toUpperCase();
    return c === 'ES' || IDIOMAS.includes(c) ? c : 'ES';
  } catch (e) {
    return 'ES';
  }
}

// Un texto en el idioma de la página. Lo que no está en la tabla sale como vino.
export function t(texto, cual = idioma()) {
  const fila = TEXTOS[texto];
  const i = IDIOMAS.indexOf(cual);
  return fila && i >= 0 ? fila[i] : texto;
}

// El nombre de un parámetro tal como lo declara el hilo de audio (que no sabe de idiomas): los
// simples por la tabla; los del ecualizador, «Banda 3: frecuencia», por partes.
export function tEtiqueta(texto, cual = idioma()) {
  if (TEXTOS[texto]) return t(texto, cual);
  // «Banda 3: Q», «Capa 2: Corte», «Capa 1: Tecla en los tiempos del volumen: Ataque»: cada parte
  const m = /^(Banda|Capa|Ruta) (\d+)(?:: (.+))?$/.exec(String(texto));
  if (!m) return texto;
  const resto = m[3] ? m[3].split(': ').map((x) => t(x, cual)).join(': ') : '';
  return `${t(m[1], cual)} ${m[2]}${resto ? `: ${resto}` : ''}`;
}

// Lo que devuelve `getParameterInfo`, con nombres y opciones en el idioma de la página.
export function traducirInfo(info, cual = idioma()) {
  if (!info || cual === 'ES') return info;
  const sal = {};
  for (const id of Object.keys(info)) {
    const x = info[id];
    if (!x || typeof x !== 'object') {
      sal[id] = x;
      continue;
    }
    const copia = Object.assign(Object.create(Object.getPrototypeOf(x)), x);
    if (typeof x.label === 'string') copia.label = tEtiqueta(x.label, cual);
    if (Array.isArray(x.choices)) copia.choices = x.choices.map((c) => t(String(c), cual));
    sal[id] = copia;
  }
  return sal;
}

// Para la prueba: que cada fila tenga los nueve idiomas.
export const _TEXTOS = TEXTOS;
export const _IDIOMAS = IDIOMAS;
