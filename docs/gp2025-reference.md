# Revisão dos circuitos de 2025 — V1.0.6

## Fontes e metodologia

- Centro de pista geográfico: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits/blob/master/f1-circuits.geojson), dados MIT (aviso em [licenses/f1-circuits-MIT.txt](licenses/f1-circuits-MIT.txt)).
- Conferência independente de sentido e linha de cronometragem: [f1data, referência de voltas de 2025](https://github.com/martintxortiz/f1data/blob/main/data/circuits.json), com posições OpenF1 e números de curvas MultiViewer. O jogo não redistribui telemetria bruta: utiliza os fatos de ordem, direção e posição relativa, registrados abaixo.
- Mapas oficiais: [FIA, Bahrein 2025](https://www.fia.com/system/files/decision-document/2025_sakhir_event_-_circuit_map_v4_-_bahrain_2025_0.pdf), [FIA, Mônaco 2025](https://www.fia.com/system/files/decision-document/2025_monaco_event_-_circuit_map_-_monaco_2025_-_revised.pdf), [Media Kit FIA/F1 2025 (inclui os circuitos)](https://api.fia.com/sites/default/files/f1_gulf_air_bahrain_grand_prix_2025_media_kit_09042025_final.pdf), [F1, atualização de Barcelona](https://www.formula1.com/pt-BR/latest/article/circuit-de-barcelona-catalunya-to-feature-new-configuration-for-2023-spanish.6ZQgemg7eOlAJbBtu56PHE), [Media Kit FIA/F1, Suzuka (página 63)](https://api.fia.com/sites/default/files/pdf_saudi_media_kit-2025-english.pdf#page=63).

Consulta em 20/12/2026; temporada de referência **2025** (não o calendário de 2026).

1. Projetar longitude/latitude em metros (X leste, Z sul), sem espelhar. Ajustar rotação/translação e comparar a sequência da linha geográfica com a volta de referência por distância normalizada. Verificar ambos os sentidos, identificar a linha de cronometragem no início da volta e projetar os pontos das curvas numeradas no centro de pista. A ordem das 24 referências foi verificada; Marina Bay exigiu inverter a ordem da fonte geográfica.
2. Reamostrar o contorno conservando curvas e usar escala uniforme dentro de cada pista. O controle dos raios limita quanto o arredondamento do motor pode cortar as curvas; aumentar a escala de circuitos com cotovelos ou pistas paralelas muito próximas protege a largura e o espaçamento das paredes.
3. O fixture de teste contém 192 amostras igualmente espaçadas do centro geográfico transformado e os pontos de curva conferidos, não extraídos da geometria final do motor. O teste compara cada trecho usando janela de fase ordenada, verifica direção no controle de volta, posição das curvas e a sequência de todos os pontos. Assim um traçado invertido ou atalho para um braço adjacente falha, mesmo em Suzuka.
4. Suzuka: primeira passagem após Degner abaixo; a reta de acesso à 130R acima. Para isso, a esteira final começa mais cedo, mantendo separação vertical superior a 8 m. Spa: amostra extra na saída da La Source preserva o cotovelo e permite escala menor; a subida de Eau Rouge recupera mais altura para a descida seguinte, sem alterar o percurso. Mônaco: túnel após Portier, inclui curva 9, termina antes da Nouvelle Chicane; posição dos portais aproximada. O comprimento de pista, elevações, esteiras, zebras, obstáculos e áreas de escape são adaptações para o simulador, sem alegação de homologação ou reprodução milimétrica.

IDs, nomes e bandeiras permanecem. As etapas oficiais ainda não disputadas de temporadas em andamento são atualizadas; resultados, regras, pistas originais e personalizadas permanecem. Recordes históricos ficam separados pela versão (já fazia parte da chave; agora a versão também é exibida no histórico).

## Auditoria

| Circuito | Referência geográfica | Sentido | Curvas de referência | Sessão OpenF1 (2025) | Escala | Comprimento simulado (m, aprox.) |
|---|---|---|---:|---:|---:|---:|
| melbourne | au-1953 | Horário | 14 | 9689 (2025-03-15) | 0.24 | 1243 |
| shanghai | cn-2004 | Horário | 16 | 9994 (2025-03-22) | 0.36 | 1908 |
| suzuka | jp-1962 | Em oito (primeiro lobo horário) | 18 | 10002 (2025-04-05) | 0.24 | 1369 |
| sakhir | bh-2002 | Horário | 15 | 10010 (2025-04-12) | 0.24 | 1259 |
| jeddah | sa-2021 | Anti-horário | 27 | 10018 (2025-04-19) | 0.24 | 1461 |
| miami | us-2022 | Anti-horário | 19 | 10029 (2025-05-03) | 0.32 | 1705 |
| imola | it-1953 | Anti-horário | 19 | 9983 (2025-05-17) | 0.24 | 1154 |
| monaco | mc-1929 | Horário | 19 | 9975 (2025-05-24) | 0.70 | 2292 |
| barcelona | es-1991 | Horário | 14 | 9967 (2025-05-31) | 0.24 | 1090 |
| montreal | ca-1978 | Horário | 14 | 9959 (2025-06-14) | 0.36 | 1545 |
| spielberg | at-1969 | Horário | 10 | 9951 (2025-06-28) | 0.24 | 1012 |
| silverstone | gb-1948 | Horário | 18 | 9943 (2025-07-05) | 0.24 | 1383 |
| spa | be-1925 | Horário | 19 | 9935 (2025-07-26) | 0.32 | 2203 |
| hungaroring | hu-1986 | Horário | 16 | 9924 (2025-08-02) | 0.28 | 1195 |
| zandvoort | nl-1948 | Horário | 14 | 9916 (2025-08-30) | 0.24 | 992 |
| monza | it-1922 | Horário | 11 | 9908 (2025-09-06) | 0.24 | 1373 |
| baku | az-2016 | Anti-horário | 20 | 9904 (2025-09-21) | 0.24 | 1407 |
| marina-bay | sg-2008 | Anti-horário | 19 | 9892 (2025-10-04) | 0.24 | 1153 |
| austin | us-2012 | Anti-horário | 20 | 9884 (2025-10-18) | 0.32 | 1709 |
| mexico-city | mx-1962 | Horário | 17 | 9873 (2025-10-25) | 0.36 | 1518 |
| interlagos | br-1940 | Anti-horário | 15 | 9865 (2025-11-08) | 0.24 | 1004 |
| las-vegas | us-2023 | Anti-horário | 17 | 9854 (2025-11-22) | 0.24 | 1467 |
| lusail | qa-2004 | Horário | 16 | 9846 (2025-11-29) | 0.24 | 1277 |
| yas-marina | ae-2009 | Anti-horário | 16 | 9835 (2025-12-06) | 0.24 | 1239 |
