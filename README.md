# Arena Marble Racing — Corrida de Bolas

Simulador 3D original de corridas de esferas em circuitos com desníveis, esteiras mecânicas e direção de TV. Versão **0.6.0**.

## Executar

Não há dependências de execução nem backend. Hospede a raiz em um servidor HTTP estático (por exemplo, GitHub Pages) ou execute:

```sh
python3 -m http.server 8080
```

Acesse http://localhost:8080 em um navegador com WebGL. Abrir `index.html` via `file://` não é recomendado porque o aplicativo usa módulos ES.

## Como utilizar

1. Escolha Serra do Vento, Porto Aurora, Mônaco, Interlagos, Spa-Francorchamps ou Cânion Rubro e **1 a 22 esferas** (uma esfera permite treino solo).
2. Em **Configurações**, personalize nome, cor, massa (3–15 g), aderência, rebote das paredes, rebote entre esferas, atrito das paredes, semente, voltas de classificação e permissão de abandono. Use **Randomizar esferas** para sortear massa/aderência e, opcionalmente, cores dos participantes ativos, preservando nomes e as configurações dos demais.
3. Clique em **Classificar + corrida**: as esferas são liberadas individualmente, sem colisões entre elas, e o melhor tempo de cada uma define a posição de largada. Por padrão há uma intermissão de 8 segundos, seguida da largada automática com esse grid. Desmarque a opção correspondente nas configurações para fazer o início manualmente.
4. Também é possível iniciar uma corrida diretamente, selecionar número de voltas, pausar, retomar ou reiniciar.
5. Escolha entre TV automática (direção acompanha líder e disputas), vista aérea, câmeras fixas por setor, onboard, perseguição e cinematográfica. Selecione qualquer esfera ativa.
6. Gráficos da transmissão: **TV temporária** (padrão) mostra posições, intervalos, tempos, telemetria e eventos por alguns segundos, com períodos de imagem limpa. Os gráficos estão no rodapé, sem cobrir a pista; o minimapa acompanha as posições reais e permanece disponível (controle Mapa). **Tela limpa** mantém apenas o circuito, mapa opcional e os indicadores básicos; **Painel completo** permite consultar toda a cronometragem permanentemente.
7. O ritmo padrão de 1× é calibrado para 1,65 segundos de simulação por segundo de exibição, sem mudar as forças, os cruzamentos de sensores ou os tempos de volta simulados. Em Configurações, selecione Original, Moderado, TV ou Rápido. Largada e intermissão mantêm seus tempos reais.
8. Ao final, consulte pódio e resultado completo. A configuração permanece no navegador e pode ser exportada/importada em JSON; arquivos antigos são compatíveis.

## Tecnologia e regras da v0.3.0

- WebGL e geometria 3D procedural: seis circuitos, declives, zebras, áreas de escape, muros baixos, pneus, arquibancadas, esteiras e cenários temáticos.
- Orientação tridimensional de cada esfera por quatérnion normalizado, com velocidade angular de rolagem calculada em coordenadas do mundo a partir da superfície e da velocidade longitudinal/lateral. Atrito de contato gera torque adicional durante impactos. O corpo não é deformável.
- Motor de movimento sobre superfície com passo fixo de 120 Hz, gravidade, resistência, colisões iterativas entre esferas (massa, impulso, restituição, atrito e separação física), impactos nas paredes com rebote e perda tangencial.
- Paredes e limites de escape compartilham a mesma descrição geométrica; os ombros afunilam nas transições. O centro da esfera é limitado pela sua dimensão física, evitando atravessar a barreira. Área aberta pode resultar em abandono, ou retorno controlado se DNF estiver desabilitado.
- Assistência automática de pista detecta falta de progresso e aplica força de recuperação sem clique ou teleporte. Recuperação/abandono fica registrado nas ocorrências. As esteiras transportam as esferas para cima.
- Sensores virtuais espaçados aproximadamente 7,5 m e linha de chegada registram passagem pelo mesmo ponto com interpolação. Intervalo de cada posição é medido em segundos em relação à esfera imediatamente anterior; se ainda não houver sensor comum consistente, o valor é apresentado como indisponível. Atraso de voltas aparece como +N V.
- Controle de sessão automático, gráficos de TV temporários no rodapé, aviso de volta mais rápida e troca de liderança confirmada. Minimapa com posição lateral real, destaque do líder/selecionado e cache da geometria. Resolução WebGL adaptativa, ritmo de reprodução independente do integrador e controles persistentes de mapa/números.
- **Limitação:** a orientação e os contatos são tridimensionais, mas a translação continua restrita à superfície curvilínea do circuito. Não há voo livre, saltos balísticos nem colisões com estruturas de outras pistas em 3D arbitrário. A resistência de rolamento/arrasto e a assistência de pista são aproximações de jogo; o navegador pode suspender a simulação em segundo plano. O grid atual e a sessão permanecem apenas na memória.

## Testar

```sh
npm test
node --check app.js
node --check renderer.js
node --check broadcast.js
node --check playback.js
```

Testes unitários cobrem as seis pistas, conclusão das sessões, grid e transição automática, 1–22 esferas, randomização, orientação 3D, impulsos e atrito, paredes, esteiras, saídas, recuperação, sensores sem duplicação, gráficos temporários e persistência (teste Chromium). O GitHub Actions executa o motor e a integração no Chromium com WebGL e captura screenshots.

## Próximas evoluções

- Física de voo livre, saltos, contato com malhas arbitrárias e impactos verticais.
- Editor visual de circuito: setor, material, inclinação e barreiras por trecho.
- Replay de ultrapassagens e acidentes, câmera de drone e zoom óptico adaptativo.
- Setores, acidentes, bandeiras e safety car mecânico.
- Campeonatos, equipes, histórico, locução e ambiente de circuitos.

## V0.3.0

Mônaco adapta a silhueta da referência a uma pista de gravidade de 829 m com duas esteiras e propulsão auxiliar abaixo de 8 m/s fora das esteiras. A elevação é original. Na V0.4.0 o trecho do porto recebeu um túnel coberto.

Antes da classificação, use **Sortear obstáculos**. A semente também controla a largada e é salva nas configurações. Randomizar esferas também troca a semente. As ilhas deixam duas passagens e os defletores obrigam a mudar a linha. O traçado permanece estável entre classificação e corrida.

Os botões numerados são ordenados por posição. Toque para acompanhar uma esfera ou marque **Seguir posição** para trocar de alvo nas ultrapassagens. **Fixa → Por setor** troca automaticamente de posto. A escolha de um posto numerado mantém o enquadramento manual.


## V0.3.1 — atualização automática e cache

Todos os módulos JS e o CSS recebem a mesma revisão de conteúdo via import map. O navegador verifica `release.json` ao abrir, retornar à aba e periodicamente. Uma revisão nova é carregada automaticamente quando a tela está em pré-largada, sem grid definido ou diálogo aberto. A atualização é adiada durante classificação, corrida, pausa e consulta do resultado. Preferências locais são preservadas.

Para publicar alterações, atualize a versão no `package.json` quando apropriado, execute `npm run release:assets` e rode `npm test`. A verificação de revisão impede que o CI aprove um pacote que reutilize os endereços dos arquivos anteriores. Nenhuma mudança na configuração atual do GitHub Pages é necessária.

## V0.4.0

- Interlagos (referência de 1990) e Spa-Francorchamps usam escala e elevações adaptadas às esferas. Mônaco tem galeria coberta e tomada interna automática.
- Escolha a quantidade de obstáculos (0–25) antes da largada. Sortear muda a disposição. As alterações da pista invalidam o grid anterior.
- Em Configurações escolha de 1 a 4 cores para cada esfera. A primeira identifica o piloto no mapa. As demais formam o degradê que gira com a esfera.
- Na classificação as liberações ocorrem a cada 4 segundos simulados, sem colisões. A corrida larga simultaneamente em duas colunas escalonadas.
- Selecione a esfera e use Teste de volta. Ela sai 12 m antes da linha, abre a volta ao cruzá-la e encerra na passagem seguinte. Fechar o resultado devolve o grid.
- Tela cheia nativa quando disponível. Nos demais navegadores, a transmissão ocupa a área visível, com controles de câmera e saída.

## V0.5.0 — obstáculos e curvas

O seletor aceita de 0 a 25 peças, com 8 para novos perfis. A semente reproduz o percurso. A composição varia com o espaço disponível e a quantidade selecionada. Em pistas curtas com muita ocupação, peças compactas têm prioridade sobre divisores longos.

- Pinos dourados fixos desviam o pelotão. Os roxos oscilam lateralmente com a simulação. Pausar congela seu movimento.
- Os defletores amarelos e pretos desviam pela lateral. Cada bifurcação conta como uma peça e tem duas rampas que voltam à mesma pista. Setas verdes aceleram e faixas laranja reduzem a velocidade. O ponto verde no mapa indica a bifurcação.
- Para reduzir bloqueios depois de impactos, pistas com obstáculos aplicam retomada gradual abaixo de 5 m/s fora das áreas de escape. A aceleração depende da velocidade e independe da classificação.
- A geometria usa arcos tangentes e adapta a largura da área de escape ao raio disponível. Os comprimentos mudaram. Evite comparar recordes com versões anteriores.


## V0.6.0 — direção inteligente de TV

A TV automática analisa os pares consecutivos da classificação em cada quadro. A distância de entrada varia de acordo com o ritmo das esferas (3,2 a 10 m, incluindo aproximação); uma margem adicional mantém o duelo durante pequenos afastamentos. A disputa pela posição mais alta tem prioridade imediata. Retardatários com uma volta de diferença não são tratados como rivais diretos. A ordem dos competidores pode inverter sem cortar a tomada, e os planos alternam depois de alguns segundos de exibição. Sem duelo, a câmera volta ao primeiro competidor ainda em prova; treino e classificação seguem uma esfera ativa. A pausa congela a decisão.

O enquadramento calcula a distância da câmera para manter as duas esferas na imagem, com margens compatíveis com a proporção da tela. No túnel é usada uma tomada longitudinal sob a cobertura. A identificação da disputa e a distância longitudinal atual aparecem no rodapé durante os intervalos dos gráficos temporários. A opção Tela limpa mantém a imagem sem essa identificação. As câmeras manuais continuam independentes. A direção não altera o motor, os tempos ou a classificação.
