## V1.15.0 — Apocalipse total

Em **Controle de prova → Obstáculos e desafios**, escolha **Apocalipse total** e clique em **Aplicar**. O atalho seleciona Extreme, intensidade Impossível, quatro obstáculos tradicionais e todos os tipos compatíveis. O primeiro setor disponível recebe uma megaestrutura. Os 51 módulos são opções para o sorteio. O número instalado depende dos trechos livres. Os 18 eventos se alternam durante a prova.

**Só megaestruturas** sorteia até oito setores entre Looping infernal, Espiral orbital, Abismo duplo e Arco celeste. Para testar uma estrutura específica, deixe apenas ela marcada em Módulos. Nos trechos magnéticos as esferas ficam presas ao piso. A distância no ranking segue o circuito original, enquanto a velocidade considera a extensão da curva em 3D. O Abismo duplo separa as faixas por altura e dá impulso extra ao caminho elevado.

Em **Configurações → Marble Battle**, use **Ativar os 51 poderes** e salve. O botão também restaura o peso padrão dos poderes com peso zero. A busca aceita símbolos ou nomes sem acentos. Os novos ataques de proximidade atingem o primeiro rival à frente no mesmo ramal em até 18 m ou, na ausência dele, o de trás. Escudos e reflexão continuam funcionando.

## V1.14.0 — Obstáculos e desafios em todos os circuitos

Em Controle de prova → Obstáculos e desafios, escolha Original para manter só as peças tradicionais e fixas, Desafios para adicionar mecanismos ou Extreme para habilitar também plataformas e relevos locais. Os limites de 4, 8, 12, 16, 30, 50 e 80 setores dependem do espaço seguro, independentemente das 25 peças tradicionais. As quantidades manuais são somadas pelo painel. Toque no i para detalhes de cada item.

A seleção inclui 30 tipos de módulo e 14 eventos temporários. A configuração acompanha o sorteio e o descritor de TV. O setor do destino troca os efeitos de cinco faixas a cada cinco segundos. A chuva de cápsulas repõe os pontos do Marble Battle. O apagão atenua a imagem no túnel. Esses efeitos são adaptações ao motor atual. O traçado-base continua preservado, sem loop vertical, roda-gigante nem seis ramais simultâneos.

## V1.13.0 — Vale das Encruzilhadas

Em Controle de prova, selecione o Vale, escolha Moderada, Aventura, Caótica ou Insana e reinicie. O nível fica salvo no navegador para a próxima geração. Os limites são 4, 8, 12 e 16 setores especiais, conforme espaço livre, além das peças habituais. O nível de competição continua independente.

A largura varia entre 6,52 e 12 m. As espirais são planas no traçado, com desnível da estrada, e podem ter de uma a cinco voltas por braço. A galeria principal escura é reservada antes dos ramais. Os canais rebaixados recebem cobertura no trecho central.

Os setores incluem gelo, borracha, vento, ímãs, disco giratório, mola, esteira de faixas, ricochete, pinos, labirinto, portões, pás, ondas, gangorra, ponte oscilante, vórtice, elevador, alçapão, montanha-russa e queda. Alguns são adaptações ao motor longitudinal. O elevador sobe e desce com acesso contínuo, o alçapão rebaixa meia pista, o vórtice é uma calha e a queda é uma rampa com salto na física avançada. Não há fila de embarque, poço vertical ou quatro saídas na mesma junção.

## V1.12.3 — Obstáculos com passagens mais livres

A dupla de amortecedores elásticos mantém os dois pinos externos, retirando o central. O braço oscilante (martelo) mantém sua oscilação, mas o eixo fica afastado da parede para abrir corredores laterais contínuos. A física, o visual, o editor e os guias de recuperação usam a nova geometria; os IDs de obstáculos salvos não mudam.

## V1.12.2 — Alcance adaptativo dos poderes

Projéteis frontais selecionam adversários à frente pela distância real acumulada na pista, sem o antigo limite de mira de poucos metros. A velocidade e o alcance de cada lançamento aumentam conforme a diferença para o alvo e reservam distância para persegui-lo em movimento. A velocidade é limitada a 120 m/s. O ataque triplo calcula o alcance por alvo e os projéteis seguem entradas e saídas físicas dos ramais. A IA tem alerta defensivo proporcional à velocidade do ataque. O caçador continua priorizando o líder e o inversor respeita a mesma volta. Escudo, reflexão, imunidade e condições reais de contato continuam válidos; onda traseira e efeitos locais preservam o alcance próprio.

## V1.12.1 — Controles do replay completo

Botões de câmera, seleção das esferas pela classificação do instante e opção de seguir posição. Em Marble Battle, os dois espaços e efeitos com tempo restante acompanham o foco, inclusive em buscas e na TV automática.

## V1.12.0 — Replay completo da sessão

Em Resultado → Rever corrida completa ou Replay → Corrida completa, escolha a esfera e câmera, altere a velocidade, pause, arraste a linha do tempo ou salte para um lance. A TV escolhe o foco automaticamente. Selecionar uma esfera durante a TV volta à perseguição. Na aérea, arraste a imagem e use o zoom. A reprodução ocorre no painel local do operador.

A captura reutiliza as amostras de 24 Hz dos replays e interpola os movimentos. Blocos de 2 s são compactados na memória em navegadores compatíveis. Não há download, upload ou histórico de replays completos. Recarregar, iniciar ou reiniciar uma sessão, trocar a pista ou aplicar configurações libera a gravação. Os melhores momentos e suas transições continuam separados.

Configurações agora tem navegação por seção e ações de salvamento fixas.

## V1.11.2 — Transição suave entre replays

- Entre lances, a imagem escurece e retorna suavemente em 440 ms, sem repetir a vinheta. A troca ocorre no ponto de maior cobertura, tanto nos melhores momentos (automático, anterior/próximo ou seleção direta) quanto nos replays avulsos e no Estúdio TV. A cortina de entrada/saída permanece.
- O próximo lance começa após o fechamento do fade, sem avançar sua gravação durante a espera. A transmissão não interpola posições de esferas entre clipes distintos. O efeito não exige renderização 3D duplicada e respeita a preferência por movimento reduzido.

## V1.11.1 — Descarte estratégico de poderes

- IA avalia os dois slots, oportunidades de uso e próximas coletas; pode guardar ambos, usar um ou descartar um/dois quando houver uma melhoria provável. Em Configurações → Marble Battle, **Descarte estratégico** vem habilitado e pode ser desligado.
- Cada descarte gera um item independente na pista, com anel duplo e símbolo que alterna a cada 0,5 s de corrida entre poderes habilitados com peso positivo. Em modo surpresa, o símbolo permanece oculto, sem impedir a rotação. Outra esfera com slot livre recebe exatamente o poder vigente no cruzamento, consumindo o item.
- O proprietário não recolhe seu próprio descarte. Sem prazo fixo: cada item não coletado permanece até seu proprietário completar novamente os dois slots e ativar um poder depois dessa reposição; desaparece também quando o proprietário encerra a prova. Ao usar antes de preencher os dois slots, o item continua na pista. Até dois descartes simultâneos por esfera evitam acúmulo infinito. O roubo mantém o funcionamento anterior. TV/replay preservam a rotação e relatório contabiliza descartados e reaproveitados.

## V1.11.0 — 29 poderes e símbolos na pista

- Dez novos poderes no Marble Battle: míssil perseguidor, caçador do líder, ataque triplo, roubo de poder, superímã, nuvem de fumaça, onda de choque traseira, turbo progressivo, inversor de posições e portal de transporte. Projéteis têm física, alcance, alvo e rastro; o caçador prioriza o primeiro colocado. O item roubado cai na pista por 18 s e pode ser recolhido por qualquer competidor (a vítima não pode recolhê-lo pelos primeiros 2,5 s).
- Inversor: troca a posição e a vantagem de um rival à frente entre esferas ativas na mesma volta. Portal: fica físico na pista, com seta verde de avanço ou roxa de retorno, disparo único no cruzamento e deslocamento configurável de 1–10 s (padrão 5, convertido em metros pela velocidade da esfera). Destinos permanecem dentro da volta, buscam espaço livre, não inventam sensores/chegadas e a volta afetada não conta para recorde de melhor volta.
- Por padrão, cápsulas exibem o símbolo 3D do poder real; permanecem estáveis até a coleta. O sorteio do reaparecimento considera a esfera prevista a chegar à faixa. Em **Configurações → Marble Battle → Mostrar símbolo do poder na pista**, desative para manter cápsulas-surpresa e o sorteio no instante da coleta. Replays e TV recebem itens caídos, portais, símbolos e transições de transporte.

## V1.10.0 — Marble Battle: ataques em movimento e recuperação

- Congelamento, descarga elétrica, orbe de frenagem e redemoinho são projéteis originais: seguem a pista, possuem alcance e velocidade limitados e só aplicam o efeito no contato. O redemoinho pode afetar até três esferas. Escudo, reflexão e imunidade continuam válidos.
- Velocidade fantasma acelera por 4,5 s (padrão), atravessa esferas e obstáculos sólidos, evita rampas de frenagem e protege de ataques; não atravessa paredes, não ignora o piso nem a gravidade. Aura e rastro distinguem o efeito. O replay/TV recebem os ataques e impactos.
- O sorteio inteligente considera posição entre esferas ativas e distância ao líder, favorecendo recuperação sem garantir um item.
- Na tela principal, em Marble Battle, escolha 0–24 pontos de coleta (três cápsulas por ponto) e use **Sortear poderes** para redistribuí-los. Em Configurações, escolha posicionamento aleatório ou distribuído. Pontos fixados no editor permanecem prioritários; pistas sem espaço suficiente informam o limite seguro. O formato eliminação continua independente da modalidade Marble Battle.

## V1.9.1 — Junções seguras e câmeras automáticas mais longas

Vale: entrada e saída coplanares, separação horizontal antes da mudança de altura, recorte da malha nas junções, proteção de apoios e reserva de área para rampas. Cinema/Fixa alternam esferas em tomadas de 15–21 s reais; clique dá prioridade de 26–32 s, retornando ao automático. TV também desacelera: líder 10 s, disputas 14 s, classificação 12 s e ângulo 11 s; eventos de chegada/incidente preservam prioridade.

## V1.9.0 — Vale das Encruzilhadas procedural

Novo traçado a cada prova independente (ou ao recarregar/reiniciar), com quatro famílias geométricas, escala, relevo, esteira em curva, descidas, setores acelerados, tobogãs físicos e caminhos curtos/longos. A classificação preserva o traçado da corrida; a transmissão recebe a geometria e semente exatas. Os circuitos restantes permanecem fixos.

## V1.8.9 — bifurcações alternantes

- Cada bifurcação troca os lados acelerador (verde) e desacelerador (laranja) em intervalos pseudoaleatórios próprios de 4 a 10 segundos de corrida. O lado definido no editor vale na largada. A geometria não se move; o efeito aplicado pela rampa e a sinalização alternam juntos, inclusive na TV e no replay. Pausar congela os relógios.

## V1.8.8 — gravidade na superfície

- A altura da pista e o peralte, inclusive suas transições, ramais e relevos transversais de rampas, determinam a gravidade de rolagem e a normal de contato.
- Esferas lentas têm menor amortecimento lateral e tentam rolar para a parte baixa antes dos guias de recuperação. A assistência continua disponível nos modos assistidos; o modo Extremo permanece sem resgate artificial. Esteiras, poderes e proteções de escape conservam suas regras.
- Os tempos de volta podem mudar em relação a versões anteriores do motor.

## V1.8.7 — Classificação em todas as câmeras

- O placar temporário de passagens e chegadas da tela principal permanece disponível em TV automática, aérea, fixa, onboard, perseguição e cinema. Mudar a tomada não reinicia o temporizador nem altera a ordem/diferenças oficiais. Tela limpa e os replays continuam sem o placar ao vivo; o ticker antigo não duplica o painel durante corridas. O Studio TV permanece independente.

## V1.8.6 — Ovais de alta velocidade

- Catálogo → Ovais: **Oval Sprint** (698 m, peralte de até 27°, 10 m de largura), **Oval Thunder** (1.019 m, até 30°, 11 m) e **Superoval Hyper** (1.398 m, até 32°, 12 m). Três circuitos originais em montanha, cidade e deserto.
- Cada circuito possui duas rampas longas de velocidade de largura total, que incluem as curvas e as aproximações. Piso turquesa e chevrons indicam aceleração; o peralte é real na geometria, normal de contato e dinâmica lateral, com transições graduais. O impulso é contínuo e condicionado ao embalo e à velocidade-alvo (16,8 / 20,3 / 22,5 m/s), não uma velocidade imposta. A esteira de retorno continua na reta final.
- As pistas são selecionadas inicialmente sem obstáculos aleatórios; o usuário pode adicioná-los nas zonas livres. Pórticos metálicos acompanham os trechos elevados e inclinados. As marcações usam malha estática, minimapas e galeria mostram os setores aceleradores. Funciona no motor e na transmissão 3D, incluindo a opção de cópia pelo editor.

## V1.8.3 — Esteiras de subida e estrutura metálica

- Configurações → Esteiras e estruturas da pista: A (borracha), B (placas articuladas, padrão), C (roletes motorizados) ou D (esportiva). A opção aleatória escolhe um acabamento por prova. Persistência no navegador e JSON; a TV recebe o acabamento efetivo do operador.
- As faixas acompanham o relógio físico/replay e a referência de transporte de 10,5 m/s. As juntas, textura, rotação aparente dos roletes e chevrons são animados por shader em malhas estáticas agrupadas; entradas/saídas têm transição rente ao mesmo perfil físico, sem degraus ou novas colisões. Detalhe distante reduzido.
- Tambores, chassis e pórticos metálicos nas rampas e em curvas elevadas selecionadas; bases, travessas e escoras abaixo da pista. A busca espacial evita pilares sobre passagens inferiores/ramais e conserva apoios simples em outros pontos.
- Som mecânico original sintetizado, contínuo e espacial, com volume independente (Estúdio de áudio → Esteiras), desligamento na pausa e na TV sem som e atenuação pela distância à rampa. A versão fica visível no rodapé.

## V1.7.0 — Vale das Encruzilhadas e oficina de traçados

- Novo circuito original **Vale das Encruzilhadas**: aproximadamente 1,13 km no traçado principal, 78 m de desnível configurado, seis ramais físicos (quatro mais curtos e dois mais longos) e oito rampas fixadas. Os ramais têm piso, paredes, inclinação e comprimento próprios; as esferas entram pela faixa lateral e retornam naturalmente à pista principal. O verde identifica trechos mais curtos e o âmbar, desvios mais longos. Distância menor não garante tempo menor: velocidade, relevo e colisões influenciam a vantagem.
- A assistência do Arcade/Competitivo pode orientar suavemente a escolha de faixa antes da bifurcação conforme a semente e a esfera, sem teleportar ou alterar artificialmente a cronometragem. Sem assistência, a entrada depende da posição física da esfera. As câmeras, replays e transmissão preservam os ramais percorridos.
- Em **Editor de circuitos → Novo esboço plano**, toque/clique para marcar pontos isolados. É possível conectá-los na ordem de inclusão ou usar **Definir ordem dos pontos** e clicar na sequência desejada. Ajuste largura, altura e raios; **Gerar pista 3D** fecha a volta, avalia as curvas e o retorno, ajusta a escala horizontal quando necessário (até 8×, mantendo proporções e altura), valida a inclinação e abre a prévia. Traçados inválidos recebem diagnóstico para correção, em vez de serem salvos sem validação.
- No editor já conectado, **Ramal alternativo (atalho / desvio)** permite definir início, fim, lado, afastamento lateral e desnível adicional. O sistema mede a diferença de comprimento e verifica colisões de geometria, curvas, rampas de retorno, túneis, escapes e outros ramais. Obstáculos fixados adicionais continuam disponíveis. Salve como circuito personalizado ou exporte o JSON.

## V1.3.0 — Marble Battle e obstáculos personalizados

- **Controle de prova → Modalidade → Marble Battle** ativa 16 poderes originais de velocidade, ataque, defesa e especiais. Marble Classic e o nível Arcade continuam sendo os padrões para novos perfis; o formato de eliminação segue independente.
- Cada ponto de coleta tem três cápsulas transversais. Por padrão são cinco pontos, reposição após cinco segundos simulados e dois espaços de inventário. A modalidade atua apenas na corrida (não na classificação ou teste individual). A posição é validada contra a largada, esteiras, túnel, escape, curvas e obstáculos.
- Cada esfera escolhe os poderes com estratégia local e personalidade sorteada, considerando rivais, curvas, ameaças e reta final. A distribuição pode favorecer a recuperação de posições. Ataques são temporários e têm proteção contra repetição imediata; não removem as regras de física ou o risco do modo extremo.
- Em **Configurações → Marble Battle**, personalize pontos automáticos, reposição, intervalo de ativação, estratégia, raridade, duração, intensidade, habilitação de cada poder, efeitos visuais e som sintetizado opcional. O editor permite inserir pontos manuais de três cápsulas, priorizados na montagem.
- O rodapé mostra os dois espaços da esfera selecionada e seu estado, sem cobrir a pista (exceto na opção Tela limpa). Replays preservam cápsulas, armadilhas e poderes; o resultado individual inclui coleta, uso, ataques, defesas, ultrapassagens sob efeito e duração dos efeitos negativos. Histórico/recordes e regras de novas temporadas distinguem a modalidade e composição.
- **Tipos de obstáculos** permite 0–25 peças aleatórias com composição personalizada exata, incluindo duas novas rampas de largura total: aceleração e desaceleração. Escolha só rampas ou qualquer mistura dos 12 tipos. A distribuição usa a semente, com opção de priorizar uniformidade. Se não houver espaço seguro, a quantidade efetiva é menor e informada; nunca há substituição por pinos ou outros tipos no modo personalizado. Peças fixadas no editor permanecem adicionais e podem ter intensidade própria.
- O editor também permite distribuir automaticamente apenas o tipo escolhido. Preferências são persistidas e exportadas no JSON. Não há dependências externas de IA ou áudio.

## V1.2.1 — Posicionamento da câmera aérea

- Na vista aérea, arraste a imagem com um dedo ou com o mouse para deslocar o enquadramento. O botão Arrastar permite desativar o gesto para voltar a rolar a página normalmente. As quatro setas ajustam a posição em relação à tela, inclusive no modo imersivo.
- O deslocamento é horizontal, preserva o zoom, a altura e a inclinação da câmera e mantém o acompanhamento normal da esfera com a posição ajustada. O ajuste é temporário: troque de câmera, use Centralizar (◎) ou enquadre o Circuito para restaurar a posição automática. O zoom continua independente.

## V1.2.0 — Níveis de competição

- Arcade (padrão): assistência ligada, sem abandono por queda/saída de pista. Mantém as colisões e a simulação, inclusive a apuração real de chegada. Configurações anteriores sem um nível explícito iniciam em Arcade, preservando circuito, esferas e demais preferências.
- Competitivo: atrito progressivo ao aproximar-se das curvas, tolerância maior da zebra, retorno gradativo pela área de escape e abandono reservado à transposição violenta da contenção. Prioriza recuperação pelo movimento; assistência mecânica dedicada após 7,5 s sem avanço. Sem teleporte ou tempos fabricados. Sorteio prioriza trechos mais retos, corredor livre e maior espaçamento, reduzindo o número de peças aleatórias apenas se o limite seguro não comportar a quantidade solicitada; peças fixadas no editor são mantidas.
- Simulação extrema: regras da V1.1.0 sem assistência, com risco de saídas e imobilizações sem resgate. Ajustes individuais levam a Personalizado, sem aplicar a calibração competitiva.
- Seleção rápida no Controle de prova e seletor com explicações nas Configurações. A escolha é salva no navegador e exportada no JSON; campeonatos novos congelam o nível na criação e registros são separados por regulamento. Temporadas anteriores conservam regras manuais.
- Auditoria de pistas sem renderização: `npm run audit:competition -- competitive 8 4 2026 all 1` (nível, peças solicitadas, esferas, sementes separadas por vírgula, IDs dos circuitos ou all, voltas). Mede cruzamentos reais, abandono, sobrevivência e assistência, com o mesmo passo físico de 1/120 s. Não promete que toda esfera terminará em todos os sorteios.

## V1.1.1 — Painéis recolhíveis

- Classificação/grid, controle de prova, telemetria, ocorrências e incidentes têm controles independentes para recolher/expandir, com título sempre visível enquanto o painel existir. A gestão conserva seu próprio estado ao recolher o controle de prova. Os controles de câmeras, replay e bandeiras exibem a mesma seta de estado. Recolher não pausa a simulação, não altera os dados e não interfere no modo de tela cheia.

## V1.1.0 — Combate, sobrevivência e telemetria de setores

- O rodapé mostra a melhor volta pessoal da esfera exibida pela câmera, o relógio da volta corrente e os três setores. Cada parcial acumula a diferença para os mesmos setores da **melhor volta completa anterior**, em verde (ganho) ou vermelho (perda); a primeira volta não tem referência. Após o cruzamento, S3 da última volta permanece visível por três segundos. Os tempos totais e voltas individuais continuam nos resultados.
- Em Controle de prova → Formato, Combate exige entre 2 e 22 esferas e exatamente N−1 voltas. Em cada volta de eliminação, a última esfera ativa só é eliminada quando a penúltima cruza a linha de chegada (todas as demais esferas em prova completaram aquela volta). A passagem do líder não antecipa a decisão; se duas esferas cruzarem no mesmo passo de física, vale o instante medido pelo sensor. Abandonos podem antecipar o desfecho; a última sobrevivente ganha. Eliminadas não colidem, não voltam à corrida e têm volta de eliminação no relatório. Campeonatos seguem o regulamento clássico.
- Em Configurações, desmarque Assistência automática para uma esfera bloqueada depender exclusivamente da gravidade, colisões, esteiras e peças móveis. A esfera continua visível e colidível; uma amarela sinaliza a imobilização. A assistência fica ligada por padrão, preservando partidas anteriores. Classificação e teste individual conservam a recuperação assistida. Com 25 obstáculos e recuperação natural, todos podem ficar imobilizados; comece com 4–8 obstáculos para uma disputa mais fluida.
- Saídas por velocidade/impacto, ligadas por padrão na interface, utilizam raio da curva, peralte, aderência, velocidade e energia lateral dependente de massa. A zebra protege em condições toleráveis; a brita dissipa energia sem puxar a esfera de volta; em alta velocidade pode ocorrer queda visível e abandono. As regras não alteram o traçado cadastrado. Desativar abandonos preserva as barreiras.
- Após a bandeirada do vencedor, retardatários têm 45 s simulados por padrão (15–120 configuráveis). Uma passagem real pela linha classifica uma esfera com voltas de atraso. Se necessário, o motor avança internamente a 10×, com a cena mantida e sem alterar os tempos oficiais. Esferas imobilizadas sem resgate ou que excederem a janela de apuração abandonam; não são inventados tempos. A apuração tem limite adicional de 60–600 s simulados conforme comprimento.
- Regras e formato persistem em configurações e JSON; histórico inclui parciais, voltas perdidas e eliminações. Testes verificam resgate por impacto real, todas as pistas, confronto e encerramento sem tempos fictícios.

# Arena Marble Racing — Corrida de Bolas

Simulador 3D original de corridas de esferas em circuitos com desníveis, esteiras mecânicas e direção de TV. Versão **1.3.0**.

## Novidades da V1.0.9

- Câmera aérea de 0,1× a 4×, com botão Circuito para enquadrar o traçado inteiro em qualquer proporção de tela; profundidade e névoa adaptadas às vistas elevadas.
- Rodapé de transmissão redesenhado: cronômetros total e da volta do líder, progresso, mapa em cartão e histórico das voltas ao tocar no cronômetro.
- Controles superiores de tela cheia mais discretos e sem botão de pausa durante a prova. A pausa continua no gerenciamento.
- O relógio da última volta permanece após a chegada; durante replays o tempo exibido acompanha a gravação.

## Novidades da V1.0.8

- Central de replays e bandeiras abaixo do palco, sem janelas sobre a corrida; acesso a lances arquivados, filtros e reprodução dos últimos segundos.
- Cortina de transmissão de 560 ms entre o ao vivo e o replay, com troca do quadro sob a cobertura e respeito à preferência de movimento reduzido.
- Zoom da câmera aérea de 0,6× a 2,4×, com botões e régua; a câmera onboard passa a olhar para frente ou para trás, inclusive em túneis.
- Os controles específicos também ficam disponíveis no modo imersivo.

## Novidades da V1.0.7

- Direção editorial: mínimo de 12 segundos de acompanhamento do duelo, cortes de ângulo espaçados em 9 segundos e até 4 segundos de desfecho depois da separação; a disputa mais à frente tem prioridade quando a transição é natural. Quedas e bandeirada do vencedor recebem cobertura especial.
- Central de bandeiras amarelas: motivo físico, esfera, setor, volta, horário simulado, situação e replay específico. Os avisos ficam disponíveis mesmo após o fim da prova. Limite de memória: 120 clipes recentes (motivos anteriores permanecem registrados).
- Régua de transmissão com replay, bandeiras, câmeras recolhíveis e modo imersivo; informação do participante efetivamente em foco, sem sobrepor a pista, e gestão agrupada. Replays automáticos aguardam uma janela editorial.

## Novidades da V1.0.6

- Revisão dos 24 circuitos da temporada de 2025 com coordenadas geográficas, sentido e linha de cronometragem conferidos contra voltas reais de referência. Ajuste dos raios para preservar os cotovelos e as chicanes sem deformar a pista. Em Suzuka, o retorno para 130R cruza por cima da passagem após Degner; em Mônaco, o túnel mantém a curva 9 e termina antes da Nouvelle Chicane.
- Catálogo e minimapa indicam a linha quadriculada e a seta na direção real; catálogo também apresenta sentido e quantidade de curvas de referência.
- Etapas oficiais pendentes dos campeonatos existentes recebem os traçados revistos; resultados e circuitos personalizados permanecem. Histórico mostra a versão do recorde para diferenciar geometrias.
- Fontes, atribuição MIT, metodologia e tabela dos 24 circuitos em [docs/gp2025-reference.md](docs/gp2025-reference.md). A revisão usa a geometria real em planta, com escala e infraestrutura de rolagem adaptadas; não é uma pista homologada.

## Novidades da V1.0.5

- **24 circuitos dos Grandes Prêmios de 2025**, com bandeira e país, na ordem do calendário de referência. Mônaco, Interlagos e Spa mantêm os IDs e traçados físicos anteriores, agora na categoria GP. São 21 traçados novos e quatro pistas Arena originais (incluindo Viaduto das Águias), além dos circuitos personalizados.
- **Catálogo visual**: miniaturas extraídas da geometria 3D, filtro por categoria e pesquisa por pista, país ou Grande Prêmio. A seleção de circuito, o editor, o campeonato e o histórico exibem as bandeiras e os países.
- Os novos percursos têm escala e elevações próprias para corrida de esferas, curvas arredondadas, áreas de escape, esteira, câmeras e capacidade para até 25 obstáculos. Suzuka inclui o cruzamento em níveis distintos. As dimensões, a posição da largada e os desníveis são adaptações, não medidas oficiais de automobilismo. O projeto não é afiliado à Fórmula 1.
- Campeonatos aceitam até 32 etapas e possuem atalhos para todo o calendário de 2025 ou as quatro pistas originais. Circuitos e campeonatos salvos anteriormente permanecem compatíveis.

## Novidades da V1.0.4

- **Melhores momentos** após a bandeirada: abra pelo resultado oficial ou pelo botão na página principal. Reviva ultrapassagens confirmadas em todo o pelotão, trocas de liderança, a vitória e os incidentes registrados.
- Navegue em ordem cronológica, use **Anterior/Próximo**, selecione um lance, filtre por qualquer participante ou tipo, reproduza em sequência automática, pause, arraste a posição e escolha a velocidade de 0,5× a 2×. O palco 3D acompanha os envolvidos e o rodapé mostra a volta e o instante do lance.
- Os clipes são estados 3D gravados automaticamente, mesmo sem replay ao vivo; não alteram o tempo, a posição ou os resultados oficiais. A galeria preserva até 96 lances, priorizando vitória, liderança e variedade de participantes. Os clipes permanecem na memória até iniciar/reiniciar outra sessão, trocar o circuito ou sair/recarregar a página; não são vídeos persistentes no histórico.

## Novidades da V1.0.3

- Contatos em coordenadas do mundo, com contorno compartilhado entre o motor e a malha de ilhas, defletores e chicanes. Pinos e barras dos obstáculos móveis têm volume, altura e velocidade próprios; a esfera pode passar por cima somente quando há folga vertical. As pontas usam o raio da esfera, inclusive antes de sua entrada no trecho da peça.
- Resolução iterativa de penetração, restituição, atrito e rotação. Passos longos são subdivididos; o resgate gradual procura uma passagem livre e, quando necessário, recua a esfera por um breve instante sem teleportá-la. As paredes respeitam a largura local e a abertura das áreas de escape.
- Três novas peças disponíveis para o editor e o sorteio avançado: **chicane alternada**, **trio de amortecedores elásticos** e **braço oscilante**. Intensidade configurável para as peças novas e móveis, mantendo até 25 obstáculos aleatórios. O mapa indica as peças por cor e a telemetria distingue contatos entre esferas, paredes e obstáculos.

## Novidades da V1.0.2

- Estúdio assistido: elementos inválidos permanecem no mapa e na lista em vermelho, com a causa. **Posição segura** procura uma alternativa próxima; **Corrigir todos** tenta recuperar todas as peças; **Distribuir obstáculos** cria até 25 peças variadas respeitando as zonas protegidas. Arraste os marcadores ou use **Mover no mapa** e desfaça alterações quando necessário.
- Selecione um ponto do traçado para editar coordenadas, altura, largura e raio de curva; **Suavizar curva** aproxima suavemente o ponto dos vizinhos. A prévia 3D usa o motor do jogo, com navegação por trecho e giro de câmera; peças inválidas são omitidas até a correção. Arquibancadas, boxes decorativos e câmeras configuráveis também podem ser adicionados.
- Obstáculos manuais e aleatórios têm intensidade variável, inclusive rampas e bifurcações. A câmera fixa automática conserva o ponto de tomada durante a passagem; cinema alterna planos móveis e estáticos; a TV seleciona disputas, incidentes e chegada.
- Saídas de pista ficam visíveis durante a queda, com motivo e replay individual. Os clipes são gravações de estados 3D mantidas na memória da sessão, não arquivos de vídeo. A classificação e o resultado usam diferença ao primeiro colocado, com tempos individuais de cada volta; a chegada destaca vencedor e próximos classificados no rodapé.

## Executar

Não há dependências de execução nem backend. Hospede a raiz em um servidor HTTP estático (por exemplo, GitHub Pages) ou execute:

```sh
python3 -m http.server 8080
```

Acesse http://localhost:8080 em um navegador com WebGL. Abrir `index.html` via `file://` não é recomendado porque o aplicativo usa módulos ES.

## Como utilizar

1. Escolha um dos 24 Grandes Prêmios, uma das quatro pistas originais Arena ou um circuito personalizado no seletor ou **Catálogo**; configure **1 a 22 esferas** (uma esfera permite treino solo).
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
- **Limitação da física clássica:** a orientação e os contatos são tridimensionais, mas a translação permanece na superfície. A V1.0 acrescenta altura e velocidade vertical durante saltos, mantendo as coordenadas horizontais curvilíneas e as fronteiras da pista. A resistência de rolamento/arrasto e a assistência de pista são aproximações de jogo; o navegador pode suspender a simulação em segundo plano. O grid atual e a sessão permanecem apenas na memória.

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


## V1.0 — corrida, transmissão e campeonatos

A física avançada vem habilitada para novos e antigos perfis. Em Configurações, desmarque Física avançada para usar o comportamento clássico. O novo modelo usa curvas com inclinação maior, três tipos de superfície pavimentada (asfalto, alta aderência e polida), rampas com crista, trajetória balística com aceleração vertical de 9,81 m/s², perda de velocidade na aterrissagem, rebote vertical amortecido e contatos que consideram a altura. A posição horizontal permanece vinculada ao referencial curvilíneo (não é um motor de corpos rígidos de movimento arbitrário). A assistência mecânica ainda fica disponível quando uma esfera perde o embalo. Não há favorecimento por posição.

Até 25 obstáculos podem ser sorteados: pinos fixos e móveis, ilhas, defletores, rampas, giradores e portões. As peças móveis são calculadas a partir do tempo de simulação e sua malha compartilha as posições com a colisão. Os portões preservam uma faixa livre. A combinação depende do espaço disponível; pistas densas podem receber mais peças compactas. As rampas azuis oferecem um salto opcional em uma das faixas. O circuito Viaduto das Águias tem cruzamento com separação vertical. Setores de alta aderência e piso polido têm cores diferentes.

A direção de TV continua priorizando a disputa mais à frente. Alterna planos laterais, perseguição, câmera baixa e aérea; eleva o plano em curvas fechadas, e a aproximação final recebe enquadramento de chegada. O replay grava estados a 24 Hz em memória, identifica ultrapassagens confirmadas nas primeiras posições, impactos fortes, abandonos ou chegadas próximas e reproduz um clipe curto em câmera lenta. Para preservar toda a ação, a prova e seu cronômetro ficam suspensos durante o replay; o botão Voltar à prova encerra a reprodução. Replays automáticos podem ser desativados e ficam suspensos acima de 2×. O botão Replay permite rever a ocorrência mais recente ou os últimos segundos gravados. Não se alteram tempos de volta ou posições originais. O replay é temporário e não é salvo como vídeo.

Os setores são cronometrados pelos sensores mais próximos de cada terço. A bandeira amarela por setor é opcional; recebe prazo de expiração simulado e reduz gradualmente a velocidade acima de 12 m/s no trecho afetado. O resultado indica a diferença exata entre P1 e P2 quando ambas terminam.

### Campeonatos e histórico

1. Configure as esferas que deseja inscrever. Abra Campeonatos, defina nome, calendário (até 32 etapas), voltas, classificação, quantidade de obstáculos, pontuação e bônus de volta rápida.
2. Os participantes, as regras, as equipes de duas esferas e os circuitos ficam congelados durante a temporada. Uma contagem ímpar deixa a última equipe com uma esfera. O calendário permite repetir circuitos.
3. Inicie cada etapa pelo campeonato. O simulador executa a classificação e a corrida automaticamente. Somente a etapa oficial concluída pontua, e a mesma etapa não é registrada duas vezes. Empates são resolvidos pela quantidade de melhores resultados.
4. O histórico local registra até 100 sessões e 500 recordes por combinação de circuito, semente, obstáculos, versão e regras. As seis temporadas anteriores permanecem arquivadas; é possível exportar os dados em JSON. Os resultados ficam no navegador, sem backend. Recarregar durante uma etapa interrompe a sessão; a rodada não pontua e pode ser iniciada novamente.

### Editor de circuitos

Abra Editor de circuitos. Comece com um modelo, arraste pontos ou acrescente pontos tocando na planta (6 a 32). Defina o desnível, o ambiente e os obstáculos. Validar verifica o comprimento, a largura das curvas, a capacidade de colocar as peças e a separação vertical de trechos próximos. Salvar e pilotar adiciona um circuito local (até 16). Exportar circuito cria um JSON que pode ser importado em outro navegador. Traçados cruzados só passam na validação quando há altura livre. A elevação global segue o perfil gravitacional do jogo; o editor não permite desenhar elevações independentes ponto a ponto.

Os testes incluem a física clássica e avançada, os sete circuitos com 22 esferas e 25 obstáculos sem abandonos, enquadramento, replays imutáveis, validação de traçado, pontuação, desempate, recordes e integração da temporada no navegador.

## V1.0.1 — Estúdio de circuitos

O editor usa coordenadas em metros, com zoom (+/−, roda do mouse ou pinça), deslocamento da planta, enquadramento automático e multiplicador de dimensões. Adicione, arraste, insira ou remova pontos de controle; o fechamento e as curvas são gerados pelo motor. Limites de segurança: 3–384 pontos, comprimento de 120 m a 12 km, até 160 elementos manuais e 25 peças sorteadas adicionais. A largura padrão da pista permanece 7,2 m; os limites visam evitar sobrecarga em dispositivos móveis.

No painel de elementos, escolha um tipo, defina a posição percentual na volta (ou toque no eixo da planta) e, para um trecho, marque também seu fim. É possível selecionar, alterar, remover ou desfazer elementos. Túneis iluminados, esteiras (com elevação adicional opcional), áreas de escape e pisos com aderências distintas atuam na malha e/ou na física; pinos, portões, peças giratórias, defletores, saltos e bifurcações são peças fixadas pelo autor. A esteira final continua automática e seu início é ajustável. A seleção de lado determina a passagem/posição das peças compatíveis. A porcentagem da volta permanece relativa quando o traçado é redimensionado ou redesenhado.

A validação reserva espaço para a largada e para cada obstáculo, verifica curvatura, inclinação e cruzamentos em desnível; rejeita sobreposições incompatíveis. O sorteio muda somente peças aleatórias, preservando os elementos manuais. Exportação/importação JSON v2 inclui coordenadas, elementos e quantidade aleatória; arquivos anteriores podem ser importados. Salvar cria uma cópia local para proteger o circuito usado em históricos e campeonatos. O projeto pode ser copiado a partir dos sete modelos originais ou desenhado em branco. O armazenamento continua local ao navegador. Circuitos extensos são renderizados por regiões próximas da câmera.

## V1.4.0 — Estúdio de transmissão

Abra **Estúdio TV > Abrir transmissão** no computador para uma janela sem botões, classificação extensa ou menus. Selecione 9:16 (Reels), 16:9, 4:5 ou 1:1 e cinco modelos de rodapé: A minimalista, B esportivo (padrão vertical), C telemetria, D horizontal (padrão 16:9), E cinematográfico. Ajuste margem, escala, opacidade, mapa e tela limpa. A imagem ocupa a proporção selecionada; a resolução final é definida na captura/OBS. Use a janela de controle para mudar câmera, posição e replays. Em prévia independente, use Enviar prévia ao vivo. A transmissão local usa BroadcastChannel; a página de controle mantém a única simulação, e a TV renderiza seus estados. Mantenha o operador aberto, sem suspender o computador. Navegadores podem limitar abas profundamente suspensas.

### Configuração Firebase (somente para dispositivos/navegadores diferentes)

1. No projeto Firebase dedicado ao Marble Ball, registre um aplicativo Web, crie Realtime Database em modo bloqueado e habilite Authentication → Anônimo.
2. Publique `database.rules.json` nas regras do banco (não use regras abertas).
3. Em Estúdio TV → Celular e outros navegadores, cole o objeto público firebaseConfig incluindo databaseURL e crie uma sala.
4. Copie o link de controle para o celular, ou o link TV para outro navegador. Autorize cada solicitação na janela principal. A sala expira após oito horas e pode ser encerrada.
5. A TV remota transmite estados compactos a 5 Hz (não vídeo), interpolados no navegador; para gravação de alta fluidez, prefira a TV local. Sem TV remota autorizada são enviados apenas dados de controle e comandos. Não compartilhe links nem use chaves administrativas. O anfitrião continua sendo a única fonte da corrida.

O Firebase real exige validação com o projeto configurado; nenhum projeto ou credencial foi incluído neste lançamento. A aba TV local funciona sem Firebase.

### V1.4.1 — Firebase Marble Ball pré-configurado

O Estúdio TV inclui a configuração Web pública padrão. Abra uma sala remota e autorize a TV ou celular; configurações locais personalizadas continuam tendo prioridade.

### V1.4.2 — Inicialização segura da sala remota

A transmissão só publica após a confirmação da criação da sala, evitando gravações prematuras e expiração durante a conexão.

### V1.4.3 — Pareamento do celular por QR Code

Após criar a sala remota no Estúdio TV, escaneie o QR Code com a câmera do celular e autorize o controle no computador. O código é gerado localmente, sem serviços de QR externos, e removido ao encerrar a sala. O link de controle continua disponível para cópia.

### V1.4.4 — Largada e posições no celular

No controle remoto, toque em **Iniciar corrida** para disparar a mesma largada do computador (inclusive o grid da classificação). O comando exige controle autorizado e fica indisponível durante a prova, a pausa, o replay e a edição. O seletor exibe a classificação real com número e pintura de cada esfera; toque na posição para segui-la mesmo após ultrapassagens. Publique a versão atual de `database.rules.json` no Firebase para aceitar o novo comando.

### V1.5.0 — Transmissão esportiva

A janela independente agora inclui cabeçalho com circuito, estado, volta e relógio; classificação lateral compacta nos modelos B/C/D com último tempo de volta (melhor volta na classificação, tempo oficial ao final), intervalo para a esfera anterior e, em 16:9, diferença para o líder. Os três primeiros permanecem visíveis; os demais alternam em grupos de até cinco a cada oito segundos (com ajuste à altura livre e às margens), sem ocupar a pista inteira. A esfera em destaque é marcada na classificação. Dados ainda não medidos aparecem como traço; abandonos e eliminações são identificados. Os modelos A/E permanecem discretos; o Estúdio TV permite desativar a classificação separadamente. Tela limpa remove todos os gráficos.

A entrada e saída de replays têm cortina de 820 ms em ambas as janelas, preservando o último quadro até a cobertura. No replay, a classificação e as amarelas ao vivo ficam ocultas. Quando bandeiras estão habilitadas, a TV sinaliza os setores afetados; no controle remoto, **Bandeiras** abre a lista das últimas 30 ocorrências, com motivo, setor, volta, horário e estado em vigor/encerrada. O painel é privado ao operador e não modifica os comandos ou regras do Firebase.

### V1.6.0 — Programa fluido e direção de prova

- Estúdio TV: classificação lateral compacta, até cinco linhas. O modo **Automática** apresenta passagens reais por volta, atualizadas conforme as esferas cruzam a linha, e resumos breves em tomadas abertas. Também existem os modos Somente passagens e Permanente.
- A TV local envia e recebe quadros no ritmo da tela (meta de 60 FPS), com interpolação de posições e rotações e sem extrapolar a física. A prévia do operador é limitada enquanto a TV local está ativa; a resolução 3D se adapta para priorizar 45–60 FPS. O Estúdio mostra FPS renderizados, frequência do sinal e resolução realmente usada, sem inserir esses dados na gravação. O desempenho depende do hardware, da resolução e do navegador. Para gravar, prefira a TV local e use Firebase somente para o controle do celular; a TV remota recebe amostras de menor frequência.
- Bandeiras amarelas ficam exclusivamente no controle; quando um clipe estiver disponível, o operador autorizado pode selecionar **Enviar replay à TV**. É necessário publicar as regras atualizadas em `database.rules.json` no Realtime Database do projeto Marble Ball (mantém acesso bloqueado a dispositivos não autorizados).
- Ao concluir a prova, o programa mostra o resultado oficial, pódio, melhor volta, tempo total, diferença e páginas automáticas para todas as esferas. Durante o replay o relatório fica oculto e volta ao encerrar; a tela limpa continua sem gráficos.

### Estúdio de áudio (V1.8.2)

A corrida utiliza amostras reais de bolinhas de gude obtidas no Freesound. Cada contato confirmado pelo motor gera um evento sonoro separado da física; colisões entre duas esferas não são duplicadas. O volume varia com a força e a distância da câmera; impactos fora do quadro são omitidos. Cada esfera em movimento no chão tem um rolamento discreto próprio, com volume por distância e direção da câmera, inclusive nas aproximações fora do quadro; a mistura limita o volume coletivo. Torcida e rolamento podem ser desligados independentemente. São 17 amostras locais, pré-carregadas após interação do usuário. Os ajustes de volume e espacialização ficam em **Configurações → Estúdio de áudio**; o botão **Som** silencia a corrida. No programa TV, clique ou toque na imagem (ou pressione **M**) para alternar a saída sem controles sobre a imagem; a TV local passa a ser a saída principal. O modo Battle mantém efeitos eletrônicos opcionais. Consulte [créditos e licenças](audio/CREDITS.md).

### Combate (V1.8.4)

- A eliminação acontece na passagem da penúltima esfera ativa, preservando a disputa pela última vaga até a linha de chegada. Voltas de vantagem não provocam eliminações prematuras; o sensor desempata passagens ocorridas no mesmo passo da simulação.

### Transmissão e replays (V1.8.5)

- Ultrapassagens próximas no mesmo pelotão viram um clipe contínuo; os filtros incluem todos os participantes. Chegadas próximas são registradas em uma tomada fixa; chegadas espaçadas ganham um clipe separado, sem deixar participantes de fora.
- Ao finalizar, as esferas continuam rolando e desaceleram visualmente, sem mudar a classificação, tempos ou colisões.
- Na câmera Transmissão TV normal, placar translúcido de passagens com ordem real e diferenças para a primeira. O painel se atualiza nas passagens (incluindo a chegada final) e some alguns segundos após completar o grupo. Em caso de grandes intervalos, oculta temporariamente até a próxima passagem.
