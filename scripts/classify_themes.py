#!/usr/bin/env python3
"""
Classificação temática auditada dos enredos do Carnaval Carioca (1932–2027).

Gera (sem alterar data/sambas.json, data/sambas.js, data/forecast_2027.json):
  - data/enredos_tematica.json
  - data/enredos_tematica.csv (UTF-8 com BOM para Excel/Google Sheets)

Uso:
  python scripts/classify_themes.py
  python scripts/classify_themes.py --audit
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
CONTENT_ENREDOS_DIR = BASE_DIR / "content" / "enredos"

SAMBAS_PATH = DATA_DIR / "sambas.json"
FORECAST_2027_PATH = DATA_DIR / "forecast_2027.json"
OVERRIDES_PATH = DATA_DIR / "enredos_tematica_overrides.json"
OUT_JSON_PATH = DATA_DIR / "enredos_tematica.json"
OUT_JS_PATH = DATA_DIR / "enredos_tematica.js"
OUT_CSV_PATH = DATA_DIR / "enredos_tematica.csv"

CATEGORIES = [
    "Religiosidade de Matriz Africana",
    "Religiosidade Cristã, Bíblica & Fé Popular",
    "Outras Mitologias & Espiritualidades",
    "História & Cultura Afro-Brasileira (Laica)",
    "História do Brasil & Povos Originários",
    "Homenagens & Biografias",
    "Regiões, Cidades & Países",
    "Arte, Literatura, Folclore & Carnaval",
    "Sociedade, Ciência, Cotidiano & Fantasia",
]

SHORT_CAT = {
    "Religiosidade de Matriz Africana": "afro_rel",
    "Religiosidade Cristã, Bíblica & Fé Popular": "crista_rel",
    "Outras Mitologias & Espiritualidades": "outras_esp",
    "História & Cultura Afro-Brasileira (Laica)": "afro_laica",
    "História do Brasil & Povos Originários": "hist_br",
    "Homenagens & Biografias": "biografia",
    "Regiões, Cidades & Países": "regioes",
    "Arte, Literatura, Folclore & Carnaval": "arte_cult",
    "Sociedade, Ciência, Cotidiano & Fantasia": "soc_fant",
}

CAT_BY_SHORT = {v: k for k, v in SHORT_CAT.items()}

LAYER_AFRO_CENTRAL = "Afro-brasileira (central)"
LAYER_AFRO_SEC = "Afro-brasileira (elemento secundário / sincretismo)"
LAYER_CRISTA_CENTRAL = "Cristã / Católica / Bíblica (central)"
LAYER_CRISTA_SEC = "Cristã / Católica / Bíblica (elemento secundário)"
LAYER_OUTRAS = "Outras espiritualidades / Mitologias"
LAYER_LAICO = "Laico (sem eixo religioso)"

VALID_LAYERS = {
    LAYER_AFRO_CENTRAL,
    LAYER_AFRO_SEC,
    LAYER_CRISTA_CENTRAL,
    LAYER_CRISTA_SEC,
    LAYER_OUTRAS,
    LAYER_LAICO,
}


def norm(text: str) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFKD", text.lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def compile_terms(phrases: list[str]) -> tuple[set[str], list[tuple[str, re.Pattern[str]]]]:
    singles: set[str] = set()
    multi: list[tuple[str, re.Pattern[str]]] = []
    seen = set()
    for p in phrases:
        np = norm(p)
        if not np or np in seen:
            continue
        seen.add(np)
        if " " not in np:
            singles.add(np)
        else:
            pat = re.compile(r"(?<![a-z0-9])" + re.escape(np) + r"(?![a-z0-9])")
            multi.append((np, pat))
    return singles, multi


# ==============================================================================
# LÉXICOS CALIBRADOS (FRASES E TERMOS SEM ACENTO, COM WORD BOUNDARY)
# ==============================================================================

# 1. Religiosidade de Matriz Africana (exclusivamente litúrgico / divindades / cultos)
AFRO_REL_STRONG = compile_terms([
    "orixa", "orixas", "oxala", "exu", "ogum", "oxum", "iansa", "oya", "xango",
    "iemanja", "yemanja", "nana buruque", "omolu", "obaluae", "oxossi", "ossain",
    "ossanha", "logun ede", "logunede", "logunedé", "oxumare", "ewá", "ewa", "obá",
    "candomble", "umbanda", "quimbanda", "tambor de mina", "xango do recife",
    "xango pernambucano", "batuque", "jare", "catimbo", "macumba", "macumbeiro",
    "macumbeira", "terreiro", "terreiros", "ile axe", "ile ife", "ile aiye", "xire", "xirê",
    "babalao", "babalorixa", "ialorixa", "yalorixa", "iyalorixa", "mae de santo",
    "pai de santo", "pombagira", "pomba gira", "zepilintra", "ze pilintra",
    "preto velho", "pretos velhos", "caboclo de umbanda", "vodum", "voduns",
    "vodun", "vodunsis", "dangbe", "arroboboi", "laroye", "eparrei", "eparrey",
    "ogunhe", "oke aro", "okê arô", "kawo", "caô", "ora ye ye o", "oraieieo",
    "odoya", "odoyá", "atoto", "saluba", "sarava", "ifa", "ebó", "ebo", "orun",
    "ayê", "olodumare", "olorun", "oduduwa", "odudua", "ibejada", "ibejis",
    "ere", "eres", "gira", "atabaque", "atabaques", "xequere", "abebe", "ofa",
    "opaxoro", "jogo de buzios", "mesa branca", "jurema sagrada",
    "encantaria", "pambunjila", "aluvaiá", "aluvaia", "nacao ketu", "nacao xamba",
    "ketu", "xamba", "jeje", "mina jeje", "orixala", "obatala", "aje", "iyami",
    "majete", "londira", "joaozinho da gomeia", "mae menininha", "mae stella",
    "tia ciata", "calunga", "reencantada", "rainha do mar", "senhora das aguas",
    "feiticaria", "feiticarias", "oracoes de azeite", "povo de santo",
    "filhos de santo", "filhas de santo", "babaçuê", "terecô",
    "sincretismo", "axexe", "pade de exu", "amala", "caruru de cosme",
    "olubaje", "aguas de oxala", "presente de iemanja", "festa de iemanja",
    "lendas dos orixas", "mitos dos orixas", "deuses africanos", "deuses negros",
    "divindades africanas", "religiao afro", "religioes de matriz africana",
    "matriz africana", "caminhos de exu", "filhos de gandhy",
    "sete saias", "maria padilha", "tranca ruas", "tiriri", "marabo",
    "ogum mege", "sao jorge guerreiro", "yabas", "iyabas", "iyabasse",
    "yalode", "ogã", "ekedi", "afoxé", "afoxe", "agere", "aguere", "alabe",
    "adarrum", "igbale", "igbalé",
])

AFRO_REL_SOFT = compile_terms([
    "axe", "dende", "aruanda", "angola", "yoruba", "ioruba", "nago", "bantu",
    "banto", "fe", "sagrado", "sagrada", "ritual", "rito", "liturgia",
    "buzios", "contas", "guias", "defumador", "incenso", "patua", "amuleto",
    "mandela", "oferenda", "despacho", "tambor", "tambores",
])

# 2. Religiosidade Cristã, Bíblica & Fé Popular
CRISTA_STRONG = compile_terms([
    "jesus", "cristo", "messias", "evangelho", "biblia", "biblico", "biblica",
    "genesis", "apocalipse", "exodo", "arca de noe", "noe", "moises", "davi",
    "salomao", "sao joao", "sao pedro", "sao paulo", "sao francisco",
    "sao jorge", "santo antonio", "sao sebastiao", "sao benedito", "sao judas",
    "sao jose", "santa luzia", "santa rita", "santa barbara", "santo expedito",
    "santo estevao", "sao cosme", "cosme e damiao", "nossa senhora",
    "aparecida", "virgem maria", "mae de deus", "senhora aparecida",
    "senhora da conceicao", "senhora de nazare", "senhora do rosario",
    "senhora da penha", "senhora da gloria", "cirio de nazare", "cirio",
    "senhor do bonfim", "bom jesus", "padre cicero", "padim cico",
    "frei damiao", "irmao dulce", "irma dulce", "santa dulce",
    "papa", "vaticano", "catolico", "catolica", "cristianismo", "cristao",
    "cristaos", "igreja", "catedral", "capela", "basilica", "altar",
    "procissao", "romaria", "romeiro", "romeiros", "peregrinacao",
    "novena", "missa", "natal", "presépio", "presepio", "reis magos",
    "folia de reis", "paixao de cristo", "semana santa", "pascoa",
    "pentecostes", "divino espirito santo", "festa do divino",
    "santos juninos", "milagre", "milagres", "anjo", "anjos", "arcanjo",
    "sao miguel", "arcanjo gabriel", "purgatorio",
    "sete pecados", "graca divina", "fe crista",
    "crucifixo", "cruzeiro", "sagrado coracao", "fatima", "lourdes",
    "guadalupe", "coracao de maria", "jerusalem", "terra santa",
    "galileia", "calvario", "ressurreicao", "redencao",
    "pagador de promessas", "padre anchieta",
    "anchieta", "apostolo", "apostolos", "profeta", "profetas",
    "joao batista", "maria madalena", "adao e eva",
    "eden", "jardim do eden", "diluvio", "torre de babel", "mandamentos",
    "santa", "santo", "devocao", "devoto", "devoção",
])

CRISTA_TITLE_EXCLUDE = compile_terms([
    "sao paulo", "sao luis", "sao salvador", "sao cristovao", "sao clemente",
    "santa teresa", "santa cruz", "santa catarina", "santa rita pescadeira",
    "espirito santo", "porto seguro", "rio de janeiro", "santo amaro",
    "sao carlos", "sao goncalo", "sao joao de meriti", "sao mateus",
    "santa clara", "sao miguel paulista", "santo andre", "sao bernardo",
    "sao caetano", "sao francisco do sul", "rio sao francisco",
    "vale do sao francisco", "velho chico", "bom jesus da lapa",
    "santo antonio de padua", "sao lourenco", "sao borja", "sao fidelis",
    "santa barbara d oeste", "sao vicente", "sao pedro da aldeia",
    "praia de santo", "igreja da penha", "largo da carioca", "santa marta",
    "sao martinho", "santo daime", "santa fe",
])

# 3. Outras Mitologias & Espiritualidades
OUTRAS_ESP_STRONG = compile_terms([
    "mitologia", "mito", "mitos", "olimpo", "zeus", "hera", "atenas", "apolo",
    "afrodite", "dionisio", "baco", "poseidon", "hades", "hermes", "artemis",
    "ares", "orfeu", "prometheus", "prometeu", "icarus", "icaro", "medusa",
    "minotauro", "centauro", "pegasus", "pegaso", "esfinge", "farao", "faraos",
    "isis", "osiris", "horus", "anubis", "ra", "amón", "egito antigo",
    "valhala", "odin", "thor", "nordico", "nordica", "viking", "vikings",
    "celta", "celtas", "druida", "druidas", "avalon", "excalibur",
    "buda", "budismo", "zen", "nirvana", "hindu", "hinduismo", "shiva",
    "krishna", "vishnu", "brahma", "ganesha", "karma", "reencarnacao",
    "espiritismo", "kardec", "chico xavier", "plano astral", "astronomia",
    "astrologia", "zodiaco", "horoscopo", "tarot", "taro", "arcano",
    "alquimia", "alquimista", "esoterismo", "esoterico", "mistico", "mistica",
    "misterios", "magia", "feitiço", "feitico", "bruxa", "bruxas", "bruxaria",
    "fada", "fadas", "duende", "duendes", "gnomo", "tupan", "tupa",
    "anhanga", "anhangá", "curupira", "iara", "yara", "boto", "boitata",
    "saci", "mula sem cabeca", "cuca", "caruana", "caruanas", "paje",
    "pajelanca", "xama", "xamanismo", "yanomami", "hutukara", "omama",
    "xapiri", "kopenawa", "nheengatu", "maia", "maias", "asteca", "astecas",
    "inca", "incas", "quetzalcoatl", "machu picchu", "el dorado", "eldorado",
    "cosmogonia", "cosmologia", "lenda indigena", "mitos indigenas",
    "universo", "cosmos", "constelacao", "galaxia", "oriental", "dragao",
    "fenix", "fênix", "unicórnio", "unicornio", "quimeras", "quimera",
    "ninfa", "ninfas", "sereia", "sereias", "milenar", "espiritual",
    "espiritualidade", "oraculo", "profecia", "cabala", "mandala",
])

# 4. História & Cultura Afro-Brasileira (Laica)
AFRO_LAICA_STRONG = compile_terms([
    "quilombo", "quilombola", "quilombolas", "palmares", "zumbi",
    "zumbi dos palmares", "dandara", "senzala", "escravidao", "escravizado",
    "escravizados", "escravo", "escravos", "abolicao", "abolicionista",
    "lei aurea", "navio negreiro", "tumbeiro", "diaspora", "atlantico negro",
    "pequena africa", "cais do valongo", "valongo", "alforria", "mucama",
    "capoeira", "berimbau", "jongo", "caxambu", "lundu", "maxixe", "maracatu",
    "samba de roda", "partido alto", "grio", "grios", "griots", "sankofa",
    "tabon", "tabons", "retornados", "costa do ouro", "male", "males",
    "revolta dos males", "levante dos males", "chibata", "joao candido",
    "chica da silva", "xica da silva", "luiza mahin", "maria felipa",
    "revolta da chibata", "nelson mandela", "martin luther king",
    "rosa parks", "panteras negras", "apartheid", "negritude", "negro",
    "negra", "negros", "negras", "raca negra", "consciencia negra",
    "orgulho negro", "pretos", "pretas", "povo preto", "raiz negra",
    "heranca africana", "africa", "africano", "africana", "africanos",
    "africanas", "africas", "mae africa", "benim", "benin", "gana",
    "nigeria", "senegal", "mocambique", "cabo verde", "guine", "congo",
    "daome", "daomé", "timbuktu", "mali", "imperio do mali", "etiopia",
    "africa do sul", "luanda", "benguela", "kizomba", "kuamba", "ubuntu",
    "bantu", "mandinga", "akan", "agudas", "aguda", "afro brasileiro",
    "afro brasileira", "afrodescendente", "racismo", "antirracismo",
    "cota", "quilombo dos palmares", "teresa de benguela", "aqualtune",
    "solano trindade", "lima barreto", "cruz e sousa", "luiz gama",
    "andre reboucas", "jose do patrocinio", "machado de assis",
    "carolina maria de jesus", "maria firmina", "conceicao evaristo",
    "abdias do nascimento", "mercedes baptista", "grande otelo",
    "pixinguinha", "donga", "joao da baiana", "candeia", "tia", "yaya",
    "cais do porto", "pedra do sal", "balanca mas nao cai",
    "100 anos de liberdade", "cem anos de liberdade",
    "mae preta", "preta velha",
])

# 5. História do Brasil & Povos Originários
HIST_BR_STRONG = compile_terms([
    "historia do brasil", "descobrimento", "cabral", "pedro alvares cabral",
    "caravela", "caravelas", "navegacoes", "colonia", "colonial", "colono",
    "brasil colonia", "imperio do brasil", "primeiro reinado", "segundo reinado",
    "dom pedro", "d pedro", "dom joao", "d joao", "imperatriz leopoldina",
    "princesa isabel", "coroa", "familia real", "corte portuguesa",
    "independencia", "sete de setembro", "ipiranga", "republica",
    "proclamacao da republica", "era vargas", "getulio", "getulio vargas",
    "jk", "juscelino", "kubitschek", "ditadura", "diretas ja", "constituição",
    "constituicao", "inconfidencia", "tiradentes", "conjuração", "conjuracao",
    "canudos", "antonio conselheiro", "contestado", "farroupilha", "farrapos",
    "balaiada", "cabanagem", "sabinada", "revolucao constitucionalista",
    "revolta da vacina", "bandeirante", "bandeirantes", "ciclo do ouro",
    "ciclo do acucar", "ciclo do cafe", "ciclo da borracha", "engenho",
    "cana de acucar", "cafe", "ouro velho", "capitanias", "sesmaria",
    "guerra do paraguai", "segunda guerra", "pracinhas", "feb",
    "indio", "indios", "indigena", "indigenas", "povo originario",
    "povos originarios", "aldeia", "oca", "tupi", "guarani", "tupinamba",
    "tupiniquim", "caete", "caetes", "caiapo", "kayapo", "xingu", "xavante",
    "pataxo", "potiguara", "terena", "ticuna", "kadiweu", "urubu kaapor",
    "pindorama", "terra brasilis", "cunha", "curumim", "cacique", "tribo",
    "tribos", "ajuricaba", "arariboia", "tibiriça", "tibirica", "peri",
    "ceci", "moema", "iracema", "500 anos", "quinhentos anos",
    "100 anos", "centenario da republica", "bicentenario",
    "imigracao", "imigrantes", "italianos", "japoneses", "alemaes",
    "arabes", "judeus", "libaneses", "colonizadores", "pioneiros",
    "lampiao", "maria bonita", "cangaco", "cangaceiro", "coronelismo",
    "chica", "bartolomeu de gusmao", "santos dumont", "duque de caxias",
    "oswaldo cruz", "barao do rio branco", "maua", "visconde de maua",
    "marechal deodoro", "floriano peixoto", "ruys barbosa", "ruy barbosa",
    "euclides da cunha", "darcy ribeiro", "brasilia",
])

# 6. Homenagens & Biografias
BIO_STRONG = compile_terms([
    "homenagem", "tributo", "em memoria", "in memoriam", "biografia",
    "trajetoria", "legado", "ao mestre", "mestre", "mestres", "centenario de",
    "vida e obra", "glorias de", "reis do", "rainha do", "eterno", "eterna",
    "saudade de", "viva", "salve", "canta", "exaltacao a", "louvacao a",
    "cartola", "candeia", "noel rosa", "noel", "pixinguinha", "donga",
    "clara nunes", "carmen miranda", "maria bethania", "bethania",
    "caetano veloso", "gilberto gil", "gal costa", "chico buarque",
    "vinicius de moraes", "tom jobim", "milton nascimento", "alcione",
    "beth carvalho", "martinho da vila", "martinho", "zeca pagodinho",
    "arlindo cruz", "jorge aragao", "dona ivone lara", "ivone lara",
    "clementina de jesus", "clementina", "elza soares", "jamelao",
    "negro beija flor", "neguinho da beija flor", "paulinho da viola",
    "silas de oliveira", "mano decio", "paulo da portela", "monarco",
    "natal da portela", "natal", "laila", "joaosinho trinta", "joaozinho trinta",
    "fernando pamplona", "rosa magalhaes", "maria augusta", "renato lage",
    "max lopes", "mestre cica", "cica", "cica", "chico anisio", "chico anysio",
    "silvio santos", "chacrinha", "hebe", "didi", "mussum", "dercy goncalves",
    "fernanda montenegro", "grande otelo", "oscarito", "mazzaropi",
    "xuxa", "roberto carlos", "tim maia", "raul seixas", "rita lee",
    "cazuza", "renato russo", "gonzaguinha", "luiz gonzaga", "dominguinhos",
    "jackson do pandeiro", "alceu valenca", "marisa monte", "ivete sangalo",
    "anitta", "emicida", "sabotage", "racionais", "ney matogrosso",
    "elis regina", "dolores duran", "maysa", "nara leao", "dalva de oliveira",
    "angela maria", "emilinha", "marlene", "orlando silva", "ataulfo alves",
    "lamartine babo", "braguinha", "ary barroso", "dorival caymmi", "caymmi",
    "jacob do bandolim", "waldir azevedo", "heitor villa lobos", "villa lobos",
    "carlos gomes", "chiquinha gonzaga", "ernesto nazareth", "chico mendes",
    "betinho", "zilda arns", "marielle", "nise da silveira", "leonel brizola",
    "brizola", "lula", "ayrton senna", "pele", "garrincha", "zico",
    "romario", "neymar", "marta", "oscar niemeyer", "niemeyer",
    "portinari", "candido portinari", "di cavalcanti", "tarsila do amaral",
    "tarsila", "aleijadinho", "burle marx", "monteiro lobato", "jorge amado",
    "guimaraes rosa", "clarice lispector", "carlos drummond", "drummond",
    "cecilia meireles", "rachel de queiroz", "graciliano ramos", "ariano suassuna",
    "suassuna", "ziraldo", "mauricio de sousa", "paulo freire", "zeneida lima",
    "zeneida", "charlie chaplin", "chaplin", "frida kahlo", "picasso",
    "van gogh", "da vinci", "shakespeare", "mozart", "beethoven",
    "elvis", "michael jackson", "bob marley", "freddie mercury",
    "beatles", "gandhi", "albert einstein", "einstein", "galileu",
    "santos dumont", "dom bosco", "castro alves", "rui barbosa",
    "jose de alencar", "olavo bilac", "manuel bandeira", "vinicius",
    "marina", "nunes", "bezerra da silva", "jorge ben", "ben jor",
    "wilson das neves", "ze keti", "nelson cavaquinho", "nelson sargento",
    "dona zica", "dona neuma", "tia surica", "aracy de almeida",
    "wilson baptista", "geraldo pereira", "isamel silva", "ismael silva",
    "carlos cachaça", "carlos cachaca", "mestre andre", "mestre marcal",
    "almir guineto", "bira presidente", "fundo de quintal", "diogo nogueira",
    "lulu santos", "djavan", "ivan lins", "edu lobo", "hermeto pascoal",
    "sivuca", "patativa do assare", "vitalino", "mestre vitalino",
    "helena theodoro", "conceicao evaristo", "eliane potiguara",
    "ailton krenak", "krenak", "laudelina", "enugbarijo",
    "pao de acucar", "rio",
])

# Remove accidental non-bio terms from BIO_STRONG
_bio_singles, _bio_multi = BIO_STRONG
BIO_STRONG = (
    _bio_singles - {"rio", "natal", "viva", "salve", "canta", "chica", "vinicius", "marina", "nunes", "mestre", "mestres"},
    [(t, p) for t, p in _bio_multi if t not in {"pao de acucar"}],
)

# 7. Regiões, Cidades & Países
REGIOES_STRONG = compile_terms([
    "bahia", "baiano", "baiana", "salvador", "pelourinho", "reconcavo",
    "chapada diamantina", "itapua", "ilheus", "porto seguro", "olodum",
    "pernambuco", "recife", "olinda", "caruaru", "fernando de noronha",
    "ceara", "fortaleza", "juazeiro", "cariri", "canudos", "sertao",
    "nordeste", "nordestino", "nordestina", "caatinga", "paraiba", "joao pessoa",
    "campina grande", "alagoas", "maceio", "sergipe", "aracaju",
    "rio grande do norte", "natal", "piaui", "teresina", "maranhao",
    "sao luis", "alcantara", "lencois maranhenses", "amazonas", "amazonia",
    "manaus", "parintins", "para", "belem do para", "marajo", "tapajos",
    "santarem", "tocantins", "acre", "rondonia", "roraima", "amapa",
    "pantanal", "mato grosso", "cuiaba", "goias", "brasilia", "cerrado",
    "minas gerais", "ouro preto", "mariana", "tiradentes", "diamantina",
    "belo horizonte", "sao joao del rei", "congonhas", "espirito santo",
    "vitoria", "rio de janeiro", "carioca", "cidade maravilhosa",
    "guanabara", "copacabana", "ipanema", "leblon", "lapa", "tijuca",
    "madureira", "oswaldo cruz", "mangueira", "salgueiro", "vila isabel",
    "padre miguel", "bangu", "ramos", "penha", "ilha do governador",
    "maracana", "quinta da boa vista", "corcovado", "pao de acucar",
    "baia de guanabara", "paqueta", "petropolis", "paraty", "buzios",
    "cabo frio", "angra", "niteroi", "marica", "baixada fluminense",
    "nova iguacu", "nilopolis", "duque de caxias", "sao goncalo",
    "suburbio", "zona norte", "zona sul", "zona oeste", "central do brasil",
    "saara", "sao cristovao", "santa teresa", "candelaria", "cinelandia",
    "sao paulo", "paulista", "paulistano", "santos", "campinas",
    "parana", "curitiba", "foz do iguacu", "santa catarina", "florianopolis",
    "rio grande do sul", "porto alegre", "pampa", "pampas", "gaucho", "gaucha",
    "america latina", "latinamente", "sul do mundo", "americas",
    "argentina", "buenos aires", "tango", "uruguai", "chile", "peru",
    "colombia", "cuba", "havana", "mexico", "caribe", "new orleans",
    "nova york", "estados unidos", "europa", "portugal", "lisboa", "coimbra",
    "porto", "espanha", "sevilla", "flamenco", "franca", "paris",
    "italia", "roma", "veneza", "napoles", "grecia", "alemanha", "holanda",
    "inglaterra", "londres", "russia", "egito", "marrocos", "arabia",
    "turquia", "india", "china", "macau", "japao", "coreia", "tailandia",
    "oceania", "australia", "polinesia", "brasilidade", "de norte a sul",
    "oeste", "norte", "leste", "sul", "norte e sul", "planeta brasil",
])

# 8. Arte, Literatura, Folclore & Carnaval
ARTE_STRONG = compile_terms([
    "carnaval", "carnavais", "carnavalesco", "carnavalesca", "escola de samba",
    "escolas de samba", "samba", "sambas", "sambista", "sambistas", "folia",
    "foliao", "festa popular", "festas populares", "festa", "festas",
    "bloco", "blocos", "cordao", "cordoes", "rancho", "ranchos", "baile",
    "bailes", "mascara", "mascaras", "pierrot", "colombina", "arlequim",
    "bateria", "passista", "porta bandeira", "mestre sala", "apoteose",
    "sapucai", "marques de sapucai", "praca onze", "avenida", "desfile",
    "entruido", "entrudo", "marchinha", "marchinhas", "choro", "chorinho",
    "frevo", "bossa nova", "mpb", "seresta", "modinha", "forro", "baiao",
    "xote", "carimbo", "ciranda", "bumba meu boi", "boi bumba", "garantido",
    "caprichoso", "cavalo marinho", "reisado", "fandango", "congo", "congada",
    "folguedo", "folguedos", "folclore", "folclorico", "lenda", "lendas",
    "conto", "contos", "fabula", "fabulas", "literatura", "livro", "livros",
    "biblioteca", "poesia", "poema", "poemas", "poeta", "poetas", "verso",
    "versos", "rima", "rimas", "prosa", "romance", "cordel", "folheto",
    "teatro", "palco", "opera", "opereta", "ballet", "bale", "danca", "dancas",
    "cinema", "filme", "filmes", "tela grande", "telona", "hollywood",
    "circo", "picadeiro", "palhaco", "malabarista", "equilibrista",
    "musica", "musical", "sinfonia", "melodia", "harmonia", "ritmo",
    "violao", "cavaquinho", "pandeiro", "tamborim", "cuica", "sanfona",
    "pintura", "pincel", "aquarela", "tela", "quadro", "arte", "artes",
    "artes plasticas", "escultura", "arquitetura", "barroco", "modernismo",
    "semana de arte moderna", "antropofagia", "antropofagico", "tropicalia",
    "radio", "televisao", "tv", "novela", "novelas", "imprensa", "jornal",
    "revista", "quadrinho", "quadrinhos", "gibi", "hq", "fotografia",
    "moda", "costura", "estilista", "artesanato", "ceramica", "bordado",
    "rendas", "boneco", "bonecos", "mamulengo", "brinquedo", "brinquedos",
    "infancia", "brincadeira", "quadrilha", "festa junina", "sao joao",
    "fogueira", "torto arado", "cabeca do santo", "a cabeca do santo",
    "macunaima", "o pequeno principe", "alice no pais das maravilhas",
    "dom quixote", "grande sertao", "sertao veredas", "auto da compadecida",
    "sitio do picapau", "emilia", "narizinho", "pedrinho", "jeca tatu",
    "capitu", "iracema", "guarani", "gabriela", "dona flor", "tieta",
    "menino de engenho", "vidas secas", "os sertoes", "casa grande",
    "senzala", "chico science", "manguebeat", "rap", "hip hop", "funk",
    "rock", "jazz", "blues", "reggae",
])

# Remove ambiguous overlap terms from ARTE_STRONG
_arte_singles, _arte_multi = ARTE_STRONG
ARTE_STRONG = (_arte_singles - {"senzala", "congo", "festa", "festas"}, _arte_multi)

# 9. Sociedade, Ciência, Cotidiano & Fantasia
SOC_FANT_STRONG = compile_terms([
    "ciencia", "cientista", "tecnologia", "futuro", "espaco", "astronauta",
    "lua", "marte", "planeta", "natureza", "meio ambiente", "ecologia",
    "ecologico", "sustentabilidade", "reciclagem", "agua", "aguas", "floresta",
    "florestas", "verde", "poluicao", "clima", "aquecimento", "preservacao",
    "fome", "miseria", "pobreza", "desigualdade", "injustica", "justica",
    "liberdade", "democracia", "politica", "eleicao", "corrupcao", "protesto",
    "critica", "direitos humanos", "cidadania", "educacao", "escola",
    "trabalho", "trabalhador", "operario", "fabrica", "industria", "comercio",
    "feira", "mercado", "dinheiro", "ouro", "petroleo", "energia", "luz",
    "eletricidade", "trem", "ferrovia", "aviao", "aviacao", "navio", "transporte",
    "saude", "medicina", "vacina", "cura", "esporte", "esportes", "futebol",
    "olimpiada", "olimpiadas", "copa do mundo", "atleta", "boxe", "basquete",
    "corrida", "automobilismo", "turfe", "joquei", "gastronomia", "culinaria",
    "cozinha", "comida", "tempero", "temperos", "pao", "vinho", "cerveja",
    "cachaca", "feijoada", "churrasco", "doce", "doces", "acucar", "chocolate",
    "milho", "mandioca", "arroz", "feijao", "cafe", "cha", "azeite",
    "sonho", "sonhos", "fantasia", "fantasias", "imaginacao", "ilusionismo",
    "ilusao", "utopia", "tempo", "relogio", "amor", "paixao", "felicidade",
    "alegria", "esperanca", "paz", "fraternidade", "solidariedade", "mulher",
    "mulheres", "feminismo", "feminino", "crianca", "criancas", "juventude",
    "idoso", "inclusao", "diversidade", "lgbt", "orgulho", "arco iris",
    "cores", "cor", "brilho", "luxo", "ouro e prata", "vaidade", "espelho",
    "sombra", "noite", "dia", "sol", "vento", "fogo", "mar", "oceano",
    "bichos", "animais", "fauna", "flora", "passaro", "passaros", "borboleta",
    "borboletas", "flores", "jardim", "arvore", "arvores", "semente",
    "rato", "ratos", "urubu", "urubus", "formiga", "abelha", "cao", "gato",
    "peixe", "baleia", "aguia", "tigre", "leao", "cavalo", "boiada",
    "sorte", "azar", "jogo", "jogos", "baralho", "loteria", "supersticao",
    "viagem", "volta ao mundo", "aventura", "segredo", "segredos", "labirinto",
    "enigma", "sonhar", "delirio", "loucura", "alucinacao", "medo", "assombracao",
    "fantasma", "vampiro", "monstro", "alienigena", "et", "ovni",
    "pedra", "cristal", "diamante", "perfume", "cheiro", "sabor", "som",
    "silencio", "palavra", "comunicacao", "telefone", "internet", "digital",
    "computador", "robo", "inteligencia artificial", "tempo de", "eram",
    "eras", "quatro estacoes", "primavera", "verao", "outono", "inverno",
])


def score_hits(
    text_norm: str,
    text_tokens: set[str],
    compiled: tuple[set[str], list[tuple[str, re.Pattern[str]]]],
    weight_single: float,
    weight_phrase: float,
) -> tuple[float, list[str]]:
    if not text_norm:
        return 0.0, []
    singles, multi = compiled
    score = 0.0
    hits: list[str] = []
    matched_singles = sorted(text_tokens & singles)
    if matched_singles:
        score += weight_single * len(matched_singles)
        hits.extend(matched_singles)
    for term, pat in multi:
        if term in text_norm and pat.search(text_norm):
            score += weight_phrase
            hits.append(term)
    return score, hits


def load_dossiers() -> dict[str, dict[str, Any]]:
    dossiers: dict[str, dict[str, Any]] = {}
    if not CONTENT_ENREDOS_DIR.exists():
        return dossiers
    for p in CONTENT_ENREDOS_DIR.glob("*.json"):
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        did = d.get("id") or p.stem
        sub = d.get("subtitulo_editorial") or ""
        res = d.get("resumo_curto") or ""
        tese_raw = d.get("tese_ensaio") or ""
        if isinstance(tese_raw, list):
            tese = " ".join(str(x) for x in tese_raw[:2])
        else:
            tese = str(tese_raw)
        dossiers[did] = {
            "subtitulo": sub,
            "resumo": res,
            "tese": tese[:800],
            "combined": f"{sub} {res} {tese[:600]}".strip(),
        }
    return dossiers


def load_corpus() -> list[dict[str, Any]]:
    raw_sambas = json.loads(SAMBAS_PATH.read_text(encoding="utf-8"))["sambas"]
    forecast_2027 = json.loads(FORECAST_2027_PATH.read_text(encoding="utf-8"))
    dossiers = load_dossiers()

    records: list[dict[str, Any]] = []
    seen_ids = set()

    for s in raw_sambas:
        rid = s.get("id") or f"{s['school_slug']}-{s['year']}"
        if rid in seen_ids:
            continue
        seen_ids.add(rid)
        dos = dossiers.get(rid) or dossiers.get(f"{s['school_slug']}-{s['year']}")
        records.append({
            "id": rid,
            "school_slug": s["school_slug"],
            "school": s["school"],
            "year": int(s["year"]),
            "decade": f"{(int(s['year']) // 10) * 10}s",
            "grupo": s.get("grupo") or "Grupo de Avaliação / Outros",
            "enredo": (s.get("enredo") or "").strip(),
            "letra": (s.get("letra") or "").strip(),
            "posicao": s.get("posicao"),
            "is_campea": bool(s.get("is_campea")),
            "is_podio": bool(s.get("is_podio")),
            "has_dossier": dos is not None,
            "dossier_text": dos["combined"] if dos else "",
        })

    for sc in forecast_2027.get("schools", []):
        slug = sc["school_slug"]
        rid = f"{slug}-2027"
        if rid in seen_ids:
            continue
        seen_ids.add(rid)
        dos = dossiers.get(rid)
        records.append({
            "id": rid,
            "school_slug": slug,
            "school": sc["school"],
            "year": 2027,
            "decade": "2020s",
            "grupo": "Grupo Especial",
            "enredo": (sc.get("enredo") or "").strip(),
            "letra": (sc.get("letra") or "").strip(),
            "posicao": None,
            "is_campea": False,
            "is_podio": False,
            "has_dossier": dos is not None,
            "dossier_text": dos["combined"] if dos else "",
        })

    records.sort(key=lambda r: (r["year"], r["grupo"], r["school"]))
    return records


def clean_crista_excludes(text_norm: str) -> str:
    cleaned = text_norm
    singles, multi = CRISTA_TITLE_EXCLUDE
    for term, pat in multi:
        if term in cleaned:
            cleaned = pat.sub(" ", cleaned)
    if singles:
        toks = [t for t in cleaned.split() if t not in singles]
        cleaned = " ".join(toks)
    return re.sub(r"\s+", " ", cleaned).strip()


def classify_record(rec: dict[str, Any]) -> dict[str, Any]:
    title_norm = norm(rec["enredo"])
    dos_norm = norm(rec["dossier_text"])
    letra_norm = norm(rec["letra"])

    # Remove falsos positivos de topônimos/nomes de escolas no eixo cristão
    title_crista_norm = clean_crista_excludes(title_norm)
    dos_crista_norm = clean_crista_excludes(dos_norm)
    letra_crista_norm = clean_crista_excludes(letra_norm)

    title_toks = set(title_norm.split())
    dos_toks = set(dos_norm.split())
    letra_toks = set(letra_norm.split())
    title_crista_toks = set(title_crista_norm.split())
    dos_crista_toks = set(dos_crista_norm.split())
    letra_crista_toks = set(letra_crista_norm.split())

    scores: dict[str, float] = {c: 0.0 for c in CATEGORIES}
    hits_title: dict[str, list[str]] = {}
    hits_dos: dict[str, list[str]] = {}
    hits_letra: dict[str, list[str]] = {}

    specs = [
        ("Religiosidade de Matriz Africana", AFRO_REL_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("Religiosidade Cristã, Bíblica & Fé Popular", CRISTA_STRONG, title_crista_norm, title_crista_toks, dos_crista_norm, dos_crista_toks, letra_crista_norm, letra_crista_toks),
        ("Outras Mitologias & Espiritualidades", OUTRAS_ESP_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("História & Cultura Afro-Brasileira (Laica)", AFRO_LAICA_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("História do Brasil & Povos Originários", HIST_BR_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("Homenagens & Biografias", BIO_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("Regiões, Cidades & Países", REGIOES_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("Arte, Literatura, Folclore & Carnaval", ARTE_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
        ("Sociedade, Ciência, Cotidiano & Fantasia", SOC_FANT_STRONG, title_norm, title_toks, dos_norm, dos_toks, letra_norm, letra_toks),
    ]

    for cat, pats, tn, tt, dn, dt, ln, lt in specs:
        ts, th = score_hits(tn, tt, pats, 4.0, 6.0)
        ds, dh = score_hits(dn, dt, pats, 1.8, 2.8)
        # Letra com peso baixo e teto, apenas para desempate/contexto
        ls, lh = score_hits(ln, lt, pats, 0.4, 0.7)
        ls = min(ls, 2.4)

        # Para evitar que palavras genéricas de "festa/samba/carnaval" na letra dominem
        if cat == "Arte, Literatura, Folclore & Carnaval":
            ls = min(ls, 1.0)
        if cat == "Religiosidade de Matriz Africana":
            soft_ts, soft_th = score_hits(tn, tt, AFRO_REL_SOFT, 1.0, 2.0)
            if th:
                ts += min(soft_ts, 2.0)
            elif len(soft_th) >= 2:
                ts += 2.0
        # Piso para não deixar só 1-2 termos soltos na letra disparar categoria religiosa
        if cat in ("Religiosidade de Matriz Africana", "Religiosidade Cristã, Bíblica & Fé Popular"):
            if not th and not dh and len(lh) < 3:
                ls = 0.0

        scores[cat] = ts + ds + ls
        hits_title[cat] = th
        hits_dos[cat] = dh
        hits_letra[cat] = lh

    # Padrões sintáticos de título para homenagens/biografias
    if re.search(r"\b(homenagem a|tributo a|centenario de|vida e obra de|salve|viva o|viva a|ao mestre|o poeta|o mestre)\b", title_norm):
        scores["Homenagens & Biografias"] += 4.5
    if re.search(r"\b(de [a-z]+ a [a-z]+|viagem ao|viagem a|rotas do|caminhos da|encantos da|encantos do|maravilhas da|maravilhas do)\b", title_norm):
        scores["Regiões, Cidades & Países"] += 1.5

    # Reforço para evitar falso positivo de "nossa senhora" / "sao" em títulos muito curtos
    if title_norm in ("", "sem enredo"):
        top_cat = "Sociedade, Ciência, Cotidiano & Fantasia"
        margin = 0.0
    else:
        ordered = sorted(scores.items(), key=lambda kv: (-kv[1], CATEGORIES.index(kv[0])))
        top_cat, top_score = ordered[0]
        second_score = ordered[1][1]
        if top_score < 0.8:
            top_cat = "Sociedade, Ciência, Cotidiano & Fantasia"
            margin = 0.0
        else:
            margin = top_score - second_score

    # Confiança heurística
    if hits_title.get(top_cat) and margin >= 2.5:
        confianca = "alta"
    elif scores[top_cat] >= 3.5 and margin >= 1.2:
        confianca = "media"
    else:
        confianca = "baixa"

    # Camada religiosa dupla (independente do tema principal, mas com invariante estrita)
    afro_t = hits_title.get("Religiosidade de Matriz Africana", [])
    afro_d = hits_dos.get("Religiosidade de Matriz Africana", [])
    afro_l = hits_letra.get("Religiosidade de Matriz Africana", [])
    crista_t = hits_title.get("Religiosidade Cristã, Bíblica & Fé Popular", [])
    crista_d = hits_dos.get("Religiosidade Cristã, Bíblica & Fé Popular", [])
    crista_l = hits_letra.get("Religiosidade Cristã, Bíblica & Fé Popular", [])
    outras_t = hits_title.get("Outras Mitologias & Espiritualidades", [])
    outras_d = hits_dos.get("Outras Mitologias & Espiritualidades", [])

    if top_cat == "Religiosidade de Matriz Africana":
        camada = LAYER_AFRO_CENTRAL
    elif top_cat == "Religiosidade Cristã, Bíblica & Fé Popular":
        camada = LAYER_CRISTA_CENTRAL
    elif top_cat == "Outras Mitologias & Espiritualidades":
        camada = LAYER_OUTRAS
    else:
        # Critério amplo: elemento secundário relevante (NÃO dispara por 1 palavra solta tipo "axé" ou "fé")
        has_afro_sec = bool(afro_t) or len(afro_d) >= 2 or len(afro_l) >= 4
        has_crista_sec = bool(crista_t) or len(crista_d) >= 2 or len(crista_l) >= 4
        has_outras_sec = bool(outras_t) or len(outras_d) >= 2

        if has_afro_sec and (not has_crista_sec or len(afro_t) + len(afro_d) + len(afro_l) >= len(crista_t) + len(crista_d) + len(crista_l)):
            camada = LAYER_AFRO_SEC
        elif has_crista_sec:
            camada = LAYER_CRISTA_SEC
        elif has_outras_sec:
            camada = LAYER_OUTRAS
        else:
            camada = LAYER_LAICO

    # Justificativa curta auditável
    ev = []
    if hits_title.get(top_cat):
        ev.append("título: " + ", ".join(hits_title[top_cat][:4]))
    if hits_dos.get(top_cat):
        ev.append("dossiê: " + ", ".join(hits_dos[top_cat][:3]))
    if not ev and hits_letra.get(top_cat):
        ev.append("letra: " + ", ".join(hits_letra[top_cat][:4]))
    if not ev:
        ev.append("classificação geral / sem termo dominante")
    justificativa = " | ".join(ev)

    return {
        "tema_principal": top_cat,
        "camada_religiosa": camada,
        "confianca": confianca,
        "justificativa": justificativa,
        "_top_score": round(scores[top_cat], 2),
        "_margin": round(margin, 2),
    }


def load_overrides() -> dict[str, dict[str, Any]]:
    if not OVERRIDES_PATH.exists():
        return {}
    return json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))


def enforce_invariants(item: dict[str, Any]) -> None:
    tp = item["tema_principal"]
    cr = item["camada_religiosa"]
    assert tp in CATEGORIES, f"Categoria inválida em {item['id']}: {tp}"
    assert cr in VALID_LAYERS, f"Camada inválida em {item['id']}: {cr}"
    if tp == "Religiosidade de Matriz Africana":
        assert cr == LAYER_AFRO_CENTRAL, f"Invariante quebrada em {item['id']}: {tp} vs {cr}"
    else:
        assert cr != LAYER_AFRO_CENTRAL, f"Invariante quebrada em {item['id']}: {tp} vs {cr}"
    if tp == "Religiosidade Cristã, Bíblica & Fé Popular":
        assert cr == LAYER_CRISTA_CENTRAL, f"Invariante quebrada em {item['id']}: {tp} vs {cr}"
    else:
        assert cr != LAYER_CRISTA_CENTRAL, f"Invariante quebrada em {item['id']}: {tp} vs {cr}"


def summarize_slice(rows: list[dict[str, Any]]) -> dict[str, Any]:
    n = len(rows)
    if n == 0:
        return {"n": 0, "temas": {}, "camadas": {}, "afro_estrito": 0, "afro_amplo": 0, "crista_estrito": 0, "crista_amplo": 0}
    tema_counts = Counter(r["tema_principal"] for r in rows)
    camada_counts = Counter(r["camada_religiosa"] for r in rows)

    temas = {
        c: {"count": tema_counts.get(c, 0), "pct": round(100.0 * tema_counts.get(c, 0) / n, 2)}
        for c in CATEGORIES
    }
    camada_order = [
        LAYER_AFRO_CENTRAL,
        LAYER_AFRO_SEC,
        LAYER_CRISTA_CENTRAL,
        LAYER_CRISTA_SEC,
        LAYER_OUTRAS,
        LAYER_LAICO,
    ]
    camadas = {
        c: {"count": camada_counts.get(c, 0), "pct": round(100.0 * camada_counts.get(c, 0) / n, 2)}
        for c in camada_order
    }
    afro_est = camada_counts.get(LAYER_AFRO_CENTRAL, 0)
    afro_sec = camada_counts.get(LAYER_AFRO_SEC, 0)
    cris_est = camada_counts.get(LAYER_CRISTA_CENTRAL, 0)
    cris_sec = camada_counts.get(LAYER_CRISTA_SEC, 0)
    outr = camada_counts.get(LAYER_OUTRAS, 0)
    laico = camada_counts.get(LAYER_LAICO, 0)

    return {
        "n": n,
        "temas": temas,
        "camadas": camadas,
        "afro_estrito": {"count": afro_est, "pct": round(100.0 * afro_est / n, 2)},
        "afro_amplo": {"count": afro_est + afro_sec, "pct": round(100.0 * (afro_est + afro_sec) / n, 2)},
        "crista_estrito": {"count": cris_est, "pct": round(100.0 * cris_est / n, 2)},
        "crista_amplo": {"count": cris_est + cris_sec, "pct": round(100.0 * (cris_est + cris_sec) / n, 2)},
        "outras_esp": {"count": outr, "pct": round(100.0 * outr / n, 2)},
        "laico": {"count": laico, "pct": round(100.0 * laico / n, 2)},
    }


def compute_titles_by_theme(rows: list[dict[str, Any]]) -> dict[str, Any]:
    out = {}
    for c in CATEGORIES:
        sub = [r for r in rows if r["tema_principal"] == c]
        champs = sum(1 for r in sub if r["is_campea"])
        pods = sum(1 for r in sub if r["is_podio"])
        out[c] = {
            "desfiles": len(sub),
            "campeas": champs,
            "podios": pods,
            "taxa_campea_pct": round(100.0 * champs / len(sub), 2) if sub else 0.0,
        }
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--audit", action="store_true", help="Imprime listas de auditoria")
    args = parser.parse_args()

    records = load_corpus()
    overrides = load_overrides()

    classified: list[dict[str, Any]] = []
    for rec in records:
        res = classify_record(rec)
        rid = rec["id"]
        if rid in overrides:
            ov = overrides[rid]
            res["tema_principal"] = ov["tema_principal"]
            res["camada_religiosa"] = ov["camada_religiosa"]
            res["justificativa"] = ov.get("justificativa", "Auditado manualmente")
            res["confianca"] = "auditado_manual"
        item = {
            "id": rid,
            "school_slug": rec["school_slug"],
            "school": rec["school"],
            "year": rec["year"],
            "decade": rec["decade"],
            "grupo": rec["grupo"],
            "enredo": rec["enredo"],
            "posicao": rec["posicao"],
            "is_campea": rec["is_campea"],
            "is_podio": rec["is_podio"],
            "has_dossier": rec["has_dossier"],
            "tema_principal": res["tema_principal"],
            "camada_religiosa": res["camada_religiosa"],
            "confianca": res["confianca"],
            "justificativa": res["justificativa"],
        }
        enforce_invariants(item)
        classified.append(item)

    if args.audit:
        print("=== RESUMO GERAL (N={}) ===".format(len(classified)))
        s_all = summarize_slice(classified)
        for k, v in s_all["temas"].items():
            print(f"  {k:44s} {v['count']:4d} ({v['pct']:5.2f}%)")
        print("--- Camadas (Geral) ---")
        for k, v in s_all["camadas"].items():
            print(f"  {k:52s} {v['count']:4d} ({v['pct']:5.2f}%)")
        print("--- Confiança ---")
        print(" ", Counter(r["confianca"] for r in classified))
        print("\n=== GRUPO ESPECIAL 2027 (12) ===")
        for r in classified:
            if r["year"] == 2027:
                print(f"  {r['id']} | {r['school']} | {r['enredo']}")
                print(f"    -> {r['tema_principal']} | {r['camada_religiosa']} [{r['confianca']}]")
        return

    # Agregações oficiais
    ge_all = [r for r in classified if r["grupo"] == "Grupo Especial"]
    ge_samb = [r for r in ge_all if r["year"] >= 1984]
    ge_2015 = [r for r in ge_all if r["year"] >= 2015]
    ge_2020 = [r for r in ge_all if r["year"] >= 2020]
    ge_1984_2026 = [r for r in ge_all if 1984 <= r["year"] <= 2026]
    ge_2015_2026 = [r for r in ge_all if 2015 <= r["year"] <= 2026]
    ge_2020_2026 = [r for r in ge_all if 2020 <= r["year"] <= 2026]
    ge_2027 = [r for r in ge_all if r["year"] == 2027]

    decades_all = sorted({r["decade"] for r in classified})
    por_decada_geral = {d: summarize_slice([r for r in classified if r["decade"] == d]) for d in decades_all}
    por_decada_ge = {d: summarize_slice([r for r in ge_all if r["decade"] == d]) for d in sorted({r["decade"] for r in ge_all})}

    # Cruzamento tema_principal x camada_religiosa (Geral e GE Era Sambódromo)
    def build_cross(rows: list[dict[str, Any]]) -> dict[str, dict[str, int]]:
        cross: dict[str, dict[str, int]] = {}
        for c in CATEGORIES:
            sub = [r for r in rows if r["tema_principal"] == c]
            cnt = Counter(r["camada_religiosa"] for r in sub)
            cross[c] = dict(cnt)
        return cross

    out_payload = {
        "meta": {
            "titulo": "Classificação Temática Auditada dos Enredos do Carnaval Carioca (1932–2027)",
            "total_desfiles": len(classified),
            "periodo": "1932–2027",
            "total_dossies_usados": sum(1 for r in classified if r["has_dossier"]),
            "total_auditados_manual": sum(1 for r in classified if r["confianca"] == "auditado_manual"),
            "distribuicao_confianca": dict(Counter(r["confianca"] for r in classified)),
            "fontes": [
                "data/sambas.json (2.833 desfiles, 1932–2026)",
                "data/forecast_2027.json (12 enredos Grupo Especial 2027)",
                "content/enredos/*.json (124 dossiês editoriais, 2017–2027)",
                "data/enredos_tematica_overrides.json (curadoria manual auditada)",
            ],
            "categorias": CATEGORIES,
        },
        "lentes": {
            "geral_1932_2027": summarize_slice(classified),
            "grupo_especial_1932_2027": summarize_slice(ge_all),
            "grupo_especial_1984_2027": summarize_slice(ge_samb),
            "grupo_especial_2015_2027": summarize_slice(ge_2015),
            "grupo_especial_2020_2027": summarize_slice(ge_2020),
            "grupo_especial_2027": summarize_slice(ge_2027),
        },
        "por_decada_geral": por_decada_geral,
        "por_decada_ge": por_decada_ge,
        "desempenho_ge_1984_2026": compute_titles_by_theme(ge_1984_2026),
        "desempenho_ge_2015_2026": compute_titles_by_theme(ge_2015_2026),
        "desempenho_ge_2020_2026": compute_titles_by_theme(ge_2020_2026),
        "cruzamento_geral": build_cross(classified),
        "cruzamento_ge_1984_2027": build_cross(ge_samb),
        "enredos": classified,
    }

    OUT_JSON_PATH.write_text(json.dumps(out_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    js_compact = json.dumps(out_payload, ensure_ascii=False, separators=(",", ":"))
    OUT_JS_PATH.write_text(f"window.ENREDOS_TEMATICA = {js_compact};\n", encoding="utf-8")

    fieldnames = [
        "year", "decade", "grupo", "school", "enredo",
        "posicao", "is_campea", "tema_principal", "camada_religiosa",
        "confianca", "justificativa",
    ]
    with OUT_CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in classified:
            writer.writerow({k: r.get(k, "") for k in fieldnames})

    print(
        f"Gerados com sucesso: {OUT_JSON_PATH.name} ({len(classified)} registros), "
        f"{OUT_JS_PATH.name} ({OUT_JS_PATH.stat().st_size / 1024:.1f} KB) e {OUT_CSV_PATH.name}"
    )


if __name__ == "__main__":
    main()
