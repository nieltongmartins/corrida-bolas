# Arena Marble Racing — Corrida de Bolas

Simulador 3D original de corridas de esferas em circuitos com desníveis, esteiras mecânicas e direção de TV. Versão inicial **0.1.0**.

## Executar

Não há dependências de execução nem backend. Hospede a raiz em um servidor HTTP estático (por exemplo, GitHub Pages) ou execute:

```sh
python3 -m http.server 8080
```

Acesse http://localhost:8080 em um navegador com WebGL. Abrir `index.html` via `file://` não é recomendado porque o aplicativo usa módulos ES.

## Como utilizar

1. Escolha Serra do Vento, Porto Aurora ou Cânion Rubro.
2. Em **Configurações**, personalize nome, cor, massa (3–15 g), aderência das 22 esferas, semente, voltas de classificação e permissão de abandono. Salve no navegador ou exporte JSON.
3. Clique em **Classificar**: as esferas são liberadas individualmente, sem colisões, e o melhor tempo de cada uma define a posição de largada.
4. Concluída a classificação, inicie a corrida usando o grid ordenado. Também é possível correr diretamente.
5. Troque câmeras e esfera selecionada em tempo real. Ajuste velocidade da simulação, pause ou reinicie a sessão. Ao final, consulte pódio e resultado completo.

## Tecnologia

- WebGL e geometria 3D procedural: três circuitos, declives, zebras, áreas de escape, muros baixos, pneus, arquibancadas e cenários temáticos, esteiras animadas.
- Motor desacoplado em coordenadas curvilíneas, passo fixo de 120 Hz, gravidade, resistência de rolamento/arrasto dependente de massa, colisões entre esferas, forças laterais e recuperação nas áreas de escape. Esteiras reais no modelo longitudinal transportam as esferas para cima, sem teleporte entre voltas.
- Cronometragem pelos cruzamentos da linha de chegada, classificação por melhor volta, ordem de corrida por progresso absoluto e ordem de chegada, pausa, abandonos e telemetria.
- TV automática, seis câmeras fixas por circuito, vista aérea, onboard, perseguição, cinematográfica; números opcionais e mapa.
- Configurações locais via localStorage e JSON; o grid atual e a sessão permanecem somente na memória.
- A física é uma aproximação em duas dimensões de progresso/lateral sobre uma superfície 3D, não um motor de corpos rígidos com seis graus de liberdade. Massa não multiplica a aceleração gravitacional: ela afeta a relação força/arrasto e a troca de momento. Não há simulação de saltos livres ou deformação das barreiras nesta versão.

## Testar

```sh
npm test
node --check app.js
node --check renderer.js
```

Os testes unitários cobrem conclusão e tempos nas três pistas, passagem do grid classificatório, colisões, influência da massa, pausas, esteiras, saídas de pista e configuração dos competidores. O workflow `Validação do simulador` também roda teste de integração em Chromium com WebGL, câmeras, armazenamento e layout móvel.

## Próximas evoluções propostas

- Física tridimensional completa, inclinação transversal e saltos com contato real.
- Editor visual de circuito, setor a setor; pit lane, barreiras, gravidade e material por trecho.
- Mais câmeras: drone, grua, zoom, replay e direção por disputa/ultrapassagem.
- Cronometragem de setores, intervalos por sensores, voltas de atraso, acidentes, bandeiras e safety car mecânico.
- Campeonatos, equipes e histórico; locução e ambiente de circuitos.
