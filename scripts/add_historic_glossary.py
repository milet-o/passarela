#!/usr/bin/env python3
"""
Expande content/glossario.json com verbetes históricos (1930s–1980s),
lugares fundadores, mestres, gêneros, instrumentos e instituições do carnaval.
Nunca sobrescreve chaves já existentes.
"""

from __future__ import annotations

import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
GLOSSARIO_PATH = BASE_DIR / "content" / "glossario.json"

NEW_ENTRIES: dict[str, dict[str, str]] = {
    # Espaços e lugares fundadores
    "praca-onze": {
        "termo": "Praça Onze",
        "origem": "Rio de Janeiro (Centro / Cidade Nova)",
        "categoria": "historia",
        "resumo": "Berço simbólico do samba urbano e palco dos primeiros desfiles oficiais das escolas de samba (1932–1941).",
        "definicao": "Espaço central da Pequena África carioca onde se reuniam tias baianas, ranchos, cordões e sambistas no início do século XX. Foi demolida em parte para a abertura da Avenida Presidente Vargas nos anos 1940, mas permanece como mito fundador do carnaval."
    },
    "avenida-presidente-vargas": {
        "termo": "Avenida Presidente Vargas",
        "origem": "Rio de Janeiro (Centro)",
        "categoria": "historia",
        "resumo": "Grande avenida inaugurada em 1944 que abrigou os desfiles principais entre as décadas de 1940 e 1970.",
        "definicao": "Aberta durante o Estado Novo sobre parte da antiga Praça Onze, a Presidente Vargas consolidou a escala monumental das escolas de samba antes da transferência definitiva para a Marquês de Sapucaí."
    },
    "avenida-rio-branco": {
        "termo": "Avenida Rio Branco",
        "origem": "Rio de Janeiro (Centro)",
        "categoria": "historia",
        "resumo": "Principal passarela dos desfiles de elite nas décadas de 1950 e 1960.",
        "definicao": "Antiga Avenida Central, foi cenário de carnavais históricos e desfiles das grandes sociedades, ranchos e escolas de samba, sendo decisiva na projeção midiática da festa."
    },
    "candelaria": {
        "termo": "Candelária",
        "origem": "Rio de Janeiro (Centro Histórico)",
        "categoria": "historia",
        "resumo": "Igreja e largo do Centro do Rio associados ao eixo histórico da Avenida Presidente Vargas.",
        "definicao": "Ponto de referência tradicional da concentração e da dispersão de desfiles carnavalescos ao longo do século XX na região central carioca."
    },
    "sambodromo": {
        "termo": "Sambódromo (Passarela do Samba)",
        "origem": "Rio de Janeiro (Marquês de Sapucaí, 1984)",
        "categoria": "historia",
        "resumo": "Passarela permanente projetada por Oscar Niemeyer e idealizada por Darcy Ribeiro em 1984.",
        "definicao": "Inaugurado no carnaval de 1984, o Sambódromo da Marquês de Sapucaí transformou a arquitetura e a transmissão televisiva dos desfiles, culminando nos arcos da Praça da Apoteose."
    },
    "morro-da-mangueira": {
        "termo": "Morro da Mangueira",
        "origem": "Rio de Janeiro (Zona Norte)",
        "categoria": "escola",
        "resumo": "Território fundador da Estação Primeira de Mangueira (1928).",
        "definicao": "Comunidade histórica da Zona Norte carioca onde nasceram sambistas como Cartola, Carlos Cachaça, Nelson Cavaquinho e Jamelão, além do Palácio do Samba."
    },
    "serrinha": {
        "termo": "Morro da Serrinha",
        "origem": "Rio de Janeiro (Madureira)",
        "categoria": "escola",
        "resumo": "Berço do Império Serrano (1947) e da tradição do jongo em Madureira.",
        "definicao": "Reduto histórico de famílias jongueiras e fundadores do Império Serrano, marcado pela memória da Prazer da Serrinha, de Dona Ivone Lara e de Silas de Oliveira."
    },
    "madureira": {
        "termo": "Madureira",
        "origem": "Rio de Janeiro (Subúrbio da Central)",
        "categoria": "escola",
        "resumo": "Bairro suburbano célebre como capital cultural do samba carioca.",
        "definicao": "Território que abriga tradições da Portela e do Império Serrano, além de rodas de samba, jongo, Mercadão e patrimônio imaterial dos subúrbios da Central."
    },
    "oswaldo-cruz": {
        "termo": "Oswaldo Cruz",
        "origem": "Rio de Janeiro (Subúrbio)",
        "categoria": "escola",
        "resumo": "Bairro berço da Portela e do conjunto histórico dos fundadores da Águia.",
        "definicao": "Ao lado de Madureira e Bento Ribeiro, Oswaldo Cruz reúne a memória da Portelinha, da Velha Guarda da Portela e de mestres como Paulo da Portela e Monarco."
    },
    "pedra-do-sal": {
        "termo": "Pedra do Sal",
        "origem": "Rio de Janeiro (Saúde / Pequena África)",
        "categoria": "historia",
        "resumo": "Marco histórico e religioso da população negra e do nascimento do samba carioca.",
        "definicao": "Localizada no bairro da Saúde, próximo ao Cais do Valongo, a Pedra do Sal foi ponto de encontro de trabalhadores portuários, capoeiristas, tias baianas e sambistas pioneiros."
    },
    "lapa": {
        "termo": "Lapa",
        "origem": "Rio de Janeiro (Centro Boêmio)",
        "categoria": "historia",
        "resumo": "Bairro símbolo da boemia, dos Arcos, da malandragem clássica e do samba carioca.",
        "definicao": "Território histórico da vida noturna do Rio, frequentado por poetas, compositores, cantores e malandros, recorrente nos enredos sobre o Rio Antigo."
    },
    "quinta-da-boa-vista": {
        "termo": "Quinta da Boa Vista",
        "origem": "Rio de Janeiro (São Cristóvão)",
        "categoria": "historia",
        "resumo": "Parque imperial que sediou a antiga residência da família real no Rio.",
        "definicao": "Cenário recorrente de enredos sobre o Brasil Império, D. Pedro I, D. Pedro II e o Museu Nacional."
    },
    "praca-tiradentes": {
        "termo": "Praça Tiradentes",
        "origem": "Rio de Janeiro (Centro)",
        "categoria": "historia",
        "resumo": "Histórico polo teatral e popular do Centro do Rio de Janeiro.",
        "definicao": "Rodeada por teatros de revista e salas de espetáculo desde o século XIX, a Praça Tiradentes aparece em enredos sobre boemia, cinema, teatro e história carioca."
    },

    # Mestres e personalidades históricas
    "ze-espinguela": {
        "termo": "Zé Espinguela",
        "origem": "História do Samba Carioca",
        "categoria": "historia",
        "resumo": "Pioneiro que organizou o primeiro concurso de escolas de samba em 1929.",
        "definicao": "Sambista e pai de santo que promoveu em sua casa, no Engenho de Dentro, a histórica disputa entre Deixa Falar, Estação Primeira e Conjunto Oswaldo Cruz."
    },
    "silas-de-oliveira": {
        "termo": "Silas de Oliveira",
        "origem": "Império Serrano (1916–1972)",
        "categoria": "escola",
        "resumo": "Considerado um dos maiores compositores de samba-enredo de todos os tempos.",
        "definicao": "Autor de clássicos como \"Aquarela Brasileira\" (1964) e \"Heróis da Liberdade\" (1969), elevou o samba-enredo a nível de épico literário e melódico."
    },
    "mano-decio": {
        "termo": "Mano Décio da Viola",
        "origem": "Império Serrano (1909–1984)",
        "categoria": "escola",
        "resumo": "Baluarte imperiano e mestre da parceria histórica com Silas de Oliveira.",
        "definicao": "Compositor fundamental da era de ouro do Império Serrano, autor de sambas célebres que moldaram o repertório clássico do carnaval carioca."
    },
    "dona-ivone-lara": {
        "termo": "Dona Ivone Lara",
        "origem": "Império Serrano (1921–2018)",
        "categoria": "escola",
        "resumo": "Primeira mulher a assinar um samba-enredo na história do desfile principal (1965).",
        "definicao": "Cantora, compositora e enfermeira pioneira, coautora de \"Os Cinco Bailes da História do Rio\" (1965) e referência maior do samba brasileiro."
    },
    "donga": {
        "termo": "Donga",
        "origem": "História do Samba (1890–1974)",
        "categoria": "historia",
        "resumo": "Compositor que registrou \"Pelo Telefone\" (1916/1917), marco inaugural da discografia do samba.",
        "definicao": "Frequentador da casa de Tia Ciata, Ernesto Joaquim Maria dos Santos teve papel decisivo na consolidação urbana e fonográfica do samba carioca."
    },
    "pixinguinha": {
        "termo": "Pixinguinha",
        "origem": "Música Brasileira (1897–1973)",
        "categoria": "historia",
        "resumo": "Gênio do choro e arranjador fundador da música popular brasileira moderna.",
        "definicao": "Flautista, saxofonista e compositor de \"Carinhoso\", integrou os Oito Batutas e conectou os quintais da Pequena África à indústria do disco e do rádio."
    },
    "joao-da-baiana": {
        "termo": "João da Baiana",
        "origem": "História do Samba (1887–1974)",
        "categoria": "historia",
        "resumo": "Introdutor histórico do pandeiro nas rodas de samba cariocas.",
        "definicao": "Filho de Tia Perciliana de Santo Amaro, levou o pandeiro às gravações e defendeu o samba em uma época de perseguição policial à cultura negra."
    },
    "ismael-silva": {
        "termo": "Ismael Silva",
        "origem": "Estácio (1905–1978)",
        "categoria": "escola",
        "resumo": "Fundador da Deixa Falar e criador da cadência moderna do samba.",
        "definicao": "Líder da turma do Estácio que acelerou e estilizou o ritmo do samba nos anos 1920, moldando a batida própria das escolas de samba."
    },
    "noel-rosa": {
        "termo": "Noel Rosa",
        "origem": "Vila Isabel (1910–1937)",
        "categoria": "escola",
        "resumo": "O Poeta da Vila, cronista genial do cotidiano carioca dos anos 1930.",
        "definicao": "Autor de clássicos como \"Com Que Roupa?\" e \"Feitiço da Vila\", conectou a classe média urbana ao samba do morro e batizou a identidade de Vila Isabel."
    },
    "ataulfo-alves": {
        "termo": "Ataulfo Alves",
        "origem": "MPB / Samba (1909–1969)",
        "categoria": "historia",
        "resumo": "Compositor mineiro radicado no Rio, célebre pelas Pastoras e pela elegância melódica.",
        "definicao": "Autor de \"Amélia\" e \"Laranja Madura\", deixou marca indelével na era do rádio e nos enredos sobre memória musical brasileira."
    },
    "nelson-cavaquinho": {
        "termo": "Nelson Cavaquinho",
        "origem": "Mangueira (1911–1986)",
        "categoria": "escola",
        "resumo": "Poeta trágico e visceral da escola da Mangueira.",
        "definicao": "Conhecido pela batida inconfundível do violão e por versos profundos como \"A Flor e o Espinho\" e \"Folhas Secas\"."
    },
    "heitor-dos-prazeres": {
        "termo": "Heitor dos Prazeres",
        "origem": "Pequena África / Rio (1898–1966)",
        "categoria": "historia",
        "resumo": "Pintor, compositor e articulador histórico das primeiras escolas de samba.",
        "definicao": "Autor do apelido \"Pequena África\" para a região portuária do Rio e criador de uma obra visual inconfundível sobre rodas de samba e cotidiano popular."
    },
    "rosa-magalhaes": {
        "termo": "Rosa Magalhães",
        "origem": "Carnavalesca (1947–2024)",
        "categoria": "escola",
        "resumo": "Maior vencedora da Era Sambódromo, célebre pela erudição visual e rigor plástico.",
        "definicao": "Professora de Belas Artes e multicampeã especialmente pela Imperatriz Leopoldinense, marcou o carnaval com refinamento barroco e narrativa literária."
    },
    "maria-augusta": {
        "termo": "Maria Augusta",
        "origem": "Carnavalesca e Jurada (1942–2025)",
        "categoria": "escola",
        "resumo": "Figura histórica da revolução estética do Salgueiro e da União da Ilha.",
        "definicao": "Discípula de Fernando Pamplona, assinou carnavais leves, criativos e revolucionários nos anos 1970 e tornou-se voz referência nos comentários de desfile."
    },
    "max-lopes": {
        "termo": "Max Lopes",
        "origem": "Carnavalesco (1949–2023)",
        "categoria": "escola",
        "resumo": "O \"Mago das Cores\", campeão por Imperatriz (1989) e Mangueira (1984 e 2002).",
        "definicao": "Mestre do uso de luz, contraste e emoção popular, deixou sua assinatura em alguns dos desfiles mais celebrados da Era Sambódromo."
    },
    "clovis-bornay": {
        "termo": "Clóvis Bornay",
        "origem": "Carnaval Carioca (1916–2005)",
        "categoria": "historia",
        "resumo": "Museólogo e lendário campeão dos concursos de fantasias de luxo.",
        "definicao": "Imortalizado nos bailes do Theatro Municipal e do Hotel Glória, elevou o luxo e a pesquisa histórica das fantasias individuais de carnaval."
    },
    "paulo-barros": {
        "termo": "Paulo Barros",
        "origem": "Carnavalesco",
        "categoria": "escola",
        "resumo": "Revolucionário cênico que popularizou alegorias humanas e ilusionismo na Sapucaí.",
        "definicao": "Multicampeão pela Unidos da Tijuca e Portela, transformou o ritmo dramático das comissões de frente e alegorias a partir dos anos 2000."
    },
    "chico-buarque": {
        "termo": "Chico Buarque",
        "origem": "MPB / Literatura (1944–)",
        "categoria": "historia",
        "resumo": "Compositor, dramaturgo e romancista celebrado pela Mangueira em 1998.",
        "definicao": "Um dos maiores autores da língua portuguesa no século XX, com obra profundamente entrelaçada ao samba, à crônica urbana e à crítica política."
    },
    "dorival-caymmi": {
        "termo": "Dorival Caymmi",
        "origem": "MPB / Bahia (1914–2008)",
        "categoria": "historia",
        "resumo": "Cronista maior da Bahia, do mar e das tradições de Itapuã.",
        "definicao": "Inspiração direta de clássicos do carnaval como \"O Que é Que a Bahia Tem?\", \"Caymmi Mostra ao Mundo\" e \"Peguei um Ita no Norte\"."
    },
    "carmem-miranda": {
        "termo": "Carmen Miranda",
        "origem": "Cultura Brasileira (1909–1955)",
        "categoria": "historia",
        "resumo": "A \"Pequena Notável\", ícone do samba na era do rádio e no cinema internacional.",
        "definicao": "Consagrou a estética estilizada da baiana e projetou ritmos brasileiros no exterior, inspirando desfiles históricos como o do Império Serrano em 1972."
    },
    "clara-nunes": {
        "termo": "Clara Nunes",
        "origem": "MPB / Portela (1942–1983)",
        "categoria": "historia",
        "resumo": "Cantora mineira que dedicou sua carreira à cultura afro-brasileira e à Portela.",
        "definicao": "Primeira mulher brasileira a vender mais de 100 mil cópias de um disco de samba, é referência afetiva recorrente em homenagens carnavalescas."
    },
    "jamelao": {
        "termo": "Jamelão",
        "origem": "Mangueira (1913–2008)",
        "categoria": "escola",
        "resumo": "Voz oficial da Estação Primeira de Mangueira por mais de 50 anos.",
        "definicao": "José Bispo Clementino dos Santos definiu o padrão vocal, sério e solene do intérprete de samba-enredo na Avenida."
    },
    "neguinho-da-beija-flor": {
        "termo": "Neguinho da Beija-Flor",
        "origem": "Beija-Flor (1949–)",
        "categoria": "escola",
        "resumo": "Voz histórica da Beija-Flor de Nilópolis desde meados dos anos 1970.",
        "definicao": "Criador do bordão \"Olha a Beija-Flor aí, gente!\", tornou-se símbolo vocal da Era Sambódromo e da trajetória vitoriosa da azul e branca de Nilópolis."
    },
    "dominguinhos-do-estacio": {
        "termo": "Dominguinhos do Estácio",
        "origem": "Intérprete (1941–2021)",
        "categoria": "escola",
        "resumo": "Intérprete marcante de campeãs por Estácio, Imperatriz e Viradouro.",
        "definicao": "Conhecido pela potência vocal e pelo swing inconfundível, eternizou clássicos como \"Liberdade, Liberdade\" (1989) e \"Paulicéia Desvairada\" (1992)."
    },
    "martinho-da-vila": {
        "termo": "Martinho da Vila",
        "origem": "Vila Isabel (1938–)",
        "categoria": "escola",
        "resumo": "Cantor, compositor e intelectual fundamental da Unidos de Vila Isabel.",
        "definicao": "Idealizador de \"Kizomba, festa da raça\" (1988) e defensor histórico do intercâmbio cultural entre o Brasil e os países africanos de língua portuguesa."
    },
    "paulinho-da-viola": {
        "termo": "Paulinho da Viola",
        "origem": "Portela (1942–)",
        "categoria": "escola",
        "resumo": "Embaixador da elegância portelense e guardião da tradição do choro e do samba.",
        "definicao": "Autor de \"Foi um Rio que Passou em Minha Vida\", sintetiza a sofisticação melódica da escola de Oswaldo Cruz e Madureira."
    },
    "monarco": {
        "termo": "Monarco",
        "origem": "Portela (1933–2021)",
        "categoria": "escola",
        "resumo": "Baluarte, presidente de honra e líder histórico da Velha Guarda da Portela.",
        "definicao": "Hildemar Diniz preservou e compôs clássicos fundamentais do samba carioca, ligando gerações da águia altaneira."
    },

    # Gêneros, instrumentos e estrutura do desfile
    "rancho": {
        "termo": "Rancho Carnavalesco",
        "origem": "Carnaval do Rio (século XIX–XX)",
        "categoria": "historia",
        "resumo": "Cortejo organizado com enredo, estandarte e alegorias que antecedeu as escolas de samba.",
        "definicao": "Trazidos da Bahia por figuras como Hilário Jovino Ferreira, os ranchos (como o Ameno Resedá) deram às escolas a ideia de enredo unitário e desfile estruturado."
    },
    "cordao": {
        "termo": "Cordão Carnavalesco",
        "origem": "Carnaval Popular Carioca",
        "categoria": "historia",
        "resumo": "Agremiação popular percussiva e mascarada das ruas cariocas entre os séculos XIX e XX.",
        "definicao": "Precedente direto dos blocos e escolas, os cordões reuniam personagens como o velho, a baiana e diabos sob forte batucada."
    },
    "grande-sociedade": {
        "termo": "Grande Sociedade",
        "origem": "Carnaval do Rio (século XIX)",
        "categoria": "historia",
        "resumo": "Clubes carnavalescos de crítica política e carros alegóricos sofisticados.",
        "definicao": "Agremiações como Tenentes do Diabo, Fenianos e Democráticos ajudaram a estabelecer a tradição de carros alegóricos e sátira política no carnaval carioca."
    },
    "entrudo": {
        "termo": "Entrudo",
        "origem": "Tradição Luso-Brasileira",
        "categoria": "historia",
        "resumo": "Antiga brincadeira popular pré-quaresma com água, limões-de-cheiro e pó.",
        "definicao": "Considerado a raiz histórica das folias de rua brasileiras antes da organização moderna dos bailes, ranchos e escolas de samba."
    },
    "samba-chula": {
        "termo": "Samba Chula",
        "origem": "Recôncavo Baiano",
        "categoria": "poetica",
        "resumo": "Vertente tradicional do samba de roda baiano com versos soltos e viola.",
        "definicao": "Marcado pela alternância entre canto poético (chula) e sapateado individual no centro da roda, é matriz direta do samba urbano carioca."
    },
    "samba-exaltacao": {
        "termo": "Samba-Exaltação",
        "origem": "Música Brasileira (anos 1930–1940)",
        "categoria": "poetica",
        "resumo": "Subgênero de tom épico e ufanista dedicado às paisagens e glórias do Brasil.",
        "definicao": "Popularizado por \"Aquarela do Brasil\" (Ary Barroso), influenciou diretamente a retórica grandiosa dos sambas-enredo das décadas de 1940 a 1960."
    },
    "samba-enredo": {
        "termo": "Samba-Enredo",
        "origem": "Escolas de Samba do Rio",
        "categoria": "poetica",
        "resumo": "Composição feita especificamente para narrar e embalar o enredo de uma escola na Avenida.",
        "definicao": "Consolidado nos anos 1930–1940 com a proibição de improvisos soltos, tornou-se um dos principais gêneros narrativos e rítmicos da música brasileira."
    },
    "frigideira": {
        "termo": "Frigideira",
        "origem": "Percussão de Bateria",
        "categoria": "glossario",
        "resumo": "Instrumento metálico percutido com baqueta, responsável pelo corte agudo na bateria.",
        "definicao": "Clássico nas baterias cariocas das décadas de 1930 a 1970, produz timbre seco e brilhante que dialoga diretamente com tamborins e chocalhos."
    },
    "agogo": {
        "termo": "Agogô",
        "origem": "Iorubá (Àgógó) / Bateria",
        "categoria": "glossario",
        "resumo": "Instrumento de campânulas metálicas com raízes no candomblé e papel melódico na bateria.",
        "definicao": "Presente nas cerimônias de terreiro e incorporado às escolas de samba, marca a linha rítmica aguda e cria identidade sonora inconfundível."
    },
    "cuica": {
        "termo": "Cuíca",
        "origem": "Matriz Banto / Bateria",
        "categoria": "glossario",
        "resumo": "Tambor de fricção que produz o lamento e o riso característicos do samba.",
        "definicao": "Instrumento afro-brasileiro de timbre vocal inconfundível, indispensável na sonoridade tradicional do samba carioca."
    },
    "tamborim": {
        "termo": "Tamborim",
        "origem": "Percussão de Bateria",
        "categoria": "glossario",
        "resumo": "Pequeno tambor de mão percutido com vareta, motor dos desenhos rítmicos da bateria.",
        "definicao": "Na ala dos tamborins, executa o tradicional \"carreteiro\" e convenções sincronizadas que sustentam a dinâmica do desfile."
    },
    "pandeiro": {
        "termo": "Pandeiro",
        "origem": "Música Brasileira / Samba",
        "categoria": "glossario",
        "resumo": "Instrumento de pele e platinelas popularizado nas rodas de samba por João da Baiana.",
        "definicao": "Emblema da malandragem e do partido-alto, funciona como pequena bateria completa na palma da mão."
    },
    "repinique": {
        "termo": "Repinique",
        "origem": "Bateria de Escola de Samba",
        "categoria": "glossario",
        "resumo": "Tambor médio de som agudo usado para puxar chamadas e convenções da bateria.",
        "definicao": "Ao lado do mestre, o repinique comanda o início, as subidas e as paradinhas de toda a orquestra percussiva."
    },
    "caixa-de-guerra": {
        "termo": "Caixa de Guerra",
        "origem": "Bateria de Escola de Samba",
        "categoria": "glossario",
        "resumo": "Tambor com esteira metálica que cria o tapete contínuo da bateria na Avenida.",
        "definicao": "Junto com os surdos, define o balanço e a assinatura sonora específica de cada agremiação carioca."
    },
    "cavaquinho": {
        "termo": "Cavaquinho",
        "origem": "Tradição Luso-Brasileira / Samba",
        "categoria": "glossario",
        "resumo": "Instrumento de quatro cordas que dá brilho harmônico e suingue ao samba.",
        "definicao": "No carro de som, o cavaco guia o andamento melódico e a pulsação harmônica junto ao violão sete cordas."
    },
    "abre-alas": {
        "termo": "Abre-Alas",
        "origem": "Desfile de Escola de Samba",
        "categoria": "sinopse",
        "resumo": "Primeiro carro alegórico do desfile, responsável por apresentar o nome e a tese da escola.",
        "definicao": "Peça de impacto inaugural logo após a comissão de frente, sintetizando a imagem de abertura e a saudação da agremiação ao público."
    },
    "porta-bandeira": {
        "termo": "Porta-Bandeira",
        "origem": "Desfile de Escola de Samba",
        "categoria": "escola",
        "resumo": "Guardiã do pavilhão oficial da escola, em dança de corte com o mestre-sala.",
        "definicao": "Herança dos antigos estandartes de ranchos e cordões, é um dos quesitos mais simbólicos e tradicionais do julgamento."
    },
    "comissao-de-frente": {
        "termo": "Comissão de Frente",
        "origem": "Desfile de Escola de Samba",
        "categoria": "sinopse",
        "resumo": "Primeiro grupo a se apresentar, cumprimentando o público e introduzindo o enredo.",
        "definicao": "Evoluiu de grupo de baluartes de fraque e cartola nos anos 1930–1980 para números teatrais altamente coreografados na Era Sambódromo."
    },
    "ala-das-baianas": {
        "termo": "Ala das Baianas",
        "origem": "Desfile de Escola de Samba",
        "categoria": "escola",
        "resumo": "Ala obrigatória que homenageia as matriarcas baianas fundadoras do samba carioca.",
        "definicao": "Com saias rodadas e giros tradicionais, representa a ancestralidade e a reverência à memória de Tia Ciata e das pioneiras da Pequena África."
    },
    "quadra": {
        "termo": "Quadra",
        "origem": "Comunidade do Samba",
        "categoria": "escola",
        "resumo": "Espaço físico e comunitário de ensaios, disputas de samba e convivência da escola.",
        "definicao": "Mais do que espaço de festas, a quadra cumpre papel social, cultural e político central na vida de cada bairro carioca."
    },
    "estandarte-de-ouro": {
        "termo": "Estandarte de Ouro",
        "origem": "O Globo (desde 1972)",
        "categoria": "historia",
        "resumo": "Mais tradicional prêmio paralelo do carnaval carioca, criado em 1972.",
        "definicao": "Concedido por um júri de jornalistas e especialistas após o desfile, reconhece os destaques artísticos e populares independentemente das notas oficiais."
    },
    "puxador": {
        "termo": "Puxador (Intérprete)",
        "origem": "Desfile de Escola de Samba",
        "categoria": "escola",
        "resumo": "Cantor principal que conduz o samba-enredo na Avenida a partir do carro de som.",
        "definicao": "Responsável por sustentar o tom, o andamento e a emoção coletiva durante toda a travessia do desfile."
    },
    "paradinha": {
        "termo": "Paradinha",
        "origem": "Bateria de Escola de Samba",
        "categoria": "glossario",
        "resumo": "Pausa rítmica coordenada da bateria que evidencia o canto da comunidade e da arquibancada.",
        "definicao": "Popularizada no carnaval carioca a partir de experiências pioneiras de mestres como André (Mocidade), tornou-se momento alto de tensão musical."
    },
    "recuo-da-bateria": {
        "termo": "Recuo da Bateria",
        "origem": "Sambódromo (Marquês de Sapucaí)",
        "categoria": "sinopse",
        "resumo": "Baia lateral da Sapucaí onde a bateria estaciona para permitir a passagem das alas finais.",
        "definicao": "Manobra técnica de precisão que define a evolução da escola e garante potência sonora até o fechamento da avenida."
    },

    # Instituições e marcos históricos
    "estado-novo": {
        "termo": "Estado Novo (1937–1945)",
        "origem": "História do Brasil",
        "categoria": "historia",
        "resumo": "Regime de Getúlio Vargas que oficializou e regulamentou os desfiles das escolas de samba.",
        "definicao": "No período, o poder público passou a subsidiar e fiscalizar os desfiles, estimulando enredos de caráter histórico e patriótico."
    },
    "uges": {
        "termo": "UGES",
        "origem": "União Geral das Escolas de Samba (1934)",
        "categoria": "historia",
        "resumo": "Primeira entidade representativa das escolas de samba do Rio de Janeiro.",
        "definicao": "Fundada em 1934, organizou os desfiles oficiais da Praça Onze e negociou subvenções com a prefeitura nas décadas de 1930 e 1940."
    },
    "fbes": {
        "termo": "FBES",
        "origem": "Federação Brasileira das Escolas de Samba (1946)",
        "categoria": "historia",
        "resumo": "Entidade fundada em 1946 que rivalizou com a UGES e antecedeu a AESCRJ.",
        "definicao": "Sua criação e posterior fusão com a UGES (1952) marcaram a reorganização institucional do carnaval carioca no pós-guerra."
    },
    "aescrj": {
        "termo": "AESCRJ",
        "origem": "Associação das Escolas de Samba (1952)",
        "categoria": "historia",
        "resumo": "Entidade que dirigiu os desfiles principais entre 1952 e 1984 e depois o grupo de acesso.",
        "definicao": "Consolidou o modelo competitivo de grupos, regulamento e apuração até a criação da LIESA em 1984."
    },
    "liesa": {
        "termo": "LIESA",
        "origem": "Liga Independente das Escolas de Samba (1984)",
        "categoria": "historia",
        "resumo": "Liga criada em 1984 para gerir os desfiles e os direitos comerciais do Grupo Especial.",
        "definicao": "Fundada no mesmo ano de inauguração do Sambódromo, profissionalizou a negociação de TV, mídia e organização das noites principais."
    },
    "desfile-das-campeas": {
        "termo": "Desfile das Campeãs",
        "origem": "Carnaval Carioca",
        "categoria": "historia",
        "resumo": "Apresentação festiva no sábado pós-carnaval reunindo as seis primeiras colocadas do Especial.",
        "definicao": "Sem pressão de julgamento, celebra o resultado da apuração na Marquês de Sapucaí e encerra a temporada oficial."
    },
}


def main() -> None:
    glossario = json.loads(GLOSSARIO_PATH.read_text(encoding="utf-8"))
    added = 0
    for k, v in NEW_ENTRIES.items():
        if k not in glossario:
            glossario[k] = v
            added += 1

    ordered = dict(sorted(glossario.items(), key=lambda kv: kv[0]))
    GLOSSARIO_PATH.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK: +{added} novos verbetes históricos adicionados (total: {len(ordered)} verbetes).")


if __name__ == "__main__":
    main()
