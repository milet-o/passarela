# Relatório de Auditoria da Base — Carnaval de São Paulo (passarela.)

Gerado em: `2026-12-30T19:09:55+00:00`

- **Registros históricos (`data/sp/sambas.json`):** 5101 (4030 escolas de samba + 1071 blocos)
- **Escolas/blocos únicos:** 272 (212 escolas de samba)
- **Período:** 1949–2027
- **Checks PASS:** 15 | **WARN:** 20 | **FAIL:** 0

## Cobertura Geral dos Campos

| Métrica | Registros | % |
|---|---:|---:|
| Com letra de samba-enredo | 3003 | 58.9% |
| Com sinopse limpa | 1596 | 31.3% |
| Com áudio MP3 | 2700 | 52.9% |
| Com carnavalesco (escolas) | 1760 | 43.7% |
| Com intérprete (escolas) | 1593 | 39.5% |
| Com mestre de bateria (escolas) | 1407 | 34.9% |
| Com 1º casal MS/PB (escolas) | 1624 | 40.3% |
| GE 2005–2026 com `notas_quesitos` | 254/311 | 81.7% |

## Distribuição por Divisão

| Divisão | Desfiles |
|---|---:|
| Acesso de Bairros / Outros | 3274 |
| Blocos | 1071 |
| Grupo Especial | 545 |
| Acesso 1 | 211 |

## Títulos Oficiais no Grupo Especial (1968–2026 — Auditados)

| Escola (`school_slug`) | Títulos Obtidos | Esperado | Anos |
|---|---:|---:|---|
| `vai-vai` | 15 | 15 | 1978, 1981, 1982, 1986, 1987, 1988, 1993, 1996, 1998, 1999, 2000, 2001, 2008, 2011, 2015 |
| `mocidade-alegre` | 13 | 13 | 1971, 1972, 1973, 1980, 2004, 2007, 2009, 2012, 2013, 2014, 2023, 2024, 2026 |
| `camisa-verde-e-branco` | 9 | 9 | 1974, 1975, 1976, 1977, 1979, 1989, 1990, 1991, 1993 |
| `rosas-de-ouro` | 8 | 8 | 1983, 1984, 1990, 1991, 1992, 1994, 2010, 2025 |
| `nene-de-vila-matilde` | 5 | 5 | 1968, 1969, 1970, 1985, 2001 |
| `gavioes-da-fiel` | 4 | 4 | 1995, 1999, 2002, 2003 |
| `imperio-de-casa-verde` | 3 | 3 | 2005, 2006, 2016 |
| `x-9-paulistana` | 2 | 2 | 1997, 2000 |
| `academicos-do-tatuape` | 2 | 2 | 2017, 2018 |
| `mancha-verde` | 2 | 2 | 2019, 2022 |
| `aguia-de-ouro` | 1 | 1 | 2020 |

## Ponte de Carreiras Unificadas (RJ ↔ SP)

| Função | Profissionais em comum | Exemplos |
|---|---:|---|
| `carnavalesco` | 61 | Albeci Pereira, Alexandre Colla, Alexandre Costa, Alexandre Louzada, Amarildo de Melo, Amauri Santos, Anderson, André Machado |
| `interprete` | 65 | Alessandro Tiganá, Alexandre, Anderson, Anderson Paz, Andinho, André Luiz, Bruno Ribas, Carlinhos de Pilares |
| `direcao_bateria` | 11 | Cláudio, Eduardo, Guilherme, Jéferson, Ricardo, Rodrigo, Ronaldo, Toninho |
| `casal_mspb` | 81 | Adriana, Alessandra, Alex Marcelino, Alexandre, Alexandro, Ana Paula, Anderson, Andréia |

## Classificação Temática — Grupo Especial Anhembi (1991–2026, n=479)

| Tema Principal | Desfiles | % |
|---|---:|---:|
| Religiosidade de Matriz Africana | 23 | 4.8% |
| Religiosidade Cristã, Bíblica & Fé Popular | 5 | 1.0% |
| Outras Mitologias & Espiritualidades | 6 | 1.2% |
| História & Cultura Afro-Brasileira (Laica) | 26 | 5.4% |
| História do Brasil & Povos Originários | 13 | 2.7% |
| Homenagens & Biografias | 17 | 3.5% |
| Regiões, Cidades & Países | 61 | 12.7% |
| Arte, Literatura, Folclore & Carnaval | 39 | 8.1% |
| Sociedade, Ciência, Cotidiano & Fantasia | 289 | 60.3% |

## Alertas (WARN)

- Letra idêntica em anos distintos: colorado-do-bras (1988, 2008)
- Letra idêntica em anos distintos: leandro-de-itaquera (1989, 2017)
- Letra idêntica em anos distintos: malungos (1991, 2008)
- Letra idêntica em anos distintos: combinados-de-sapopemba (1992, 2015)
- Letra idêntica em anos distintos: leandro-de-itaquera (1992, 2023)
- Letra idêntica em anos distintos: uniao-independente-da-zona-sul (1995, 2017)
- Letra idêntica em anos distintos: nene-de-vila-matilde (1997, 2022)
- Letra idêntica em anos distintos: mocidade-independente-da-zona-leste (2001, 2008)
- Letra idêntica em anos distintos: leandro-de-itaquera (2001, 2024)
- Letra idêntica em anos distintos: imperatriz-da-pauliceia (2003, 2016)
- Letra idêntica em anos distintos: camisa-verde-e-branco (2003, 2017)
- Letra idêntica em anos distintos: s-imperador-do-ipiranga (2004, 2017)
- Letra idêntica em anos distintos: unidos-de-vila-maria (2005, 2027)
- Letra idêntica em anos distintos: vai-vai (2005, 2023)
- Letra idêntica em anos distintos: mancha-verde (2006, 2014)
- Letra idêntica em anos distintos: tom-maior (2009, 2025)
- Letra idêntica em anos distintos: leandro-de-itaquera (2009, 2027)
- Letra idêntica em anos distintos: unidos-do-guarau (2010, 2019)
- Letra idêntica em anos distintos: mancha-verde (2012, 2026)
- Letra idêntica em anos distintos: imperatriz-da-sul (2016, 2022)
