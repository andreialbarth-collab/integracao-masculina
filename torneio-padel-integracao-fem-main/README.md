# Torneio Impulse Padel BVB — Masculino

Sistema estático (HTML + CSS + JS, sem build) para sorteio de duplas, lançamento de placares e classificação do torneio.

## Publicar na Vercel

A Vercel não aceita upload de .zip pelo painel. Use uma das opções:

**Opção A — GitHub (recomendada)**
1. Descompacte o zip.
2. Crie um repositório no GitHub e envie os arquivos.
3. Na Vercel: *Add New → Project → Import* o repositório. Framework Preset: **Other**. Sem build command. Deploy.

**Opção B — Vercel CLI**
```bash
cd torneio-padel-integracao-fem-main
npx vercel --prod
```

## Uso
1. Aba **Jogadores**: cadastre os 20 participantes iniciais. Use **Adicionar jogador** para ampliar o cadastro. A quantidade de inscritos deve ser múltipla de 4 e igual ou superior a 16.
2. Aba **Rodadas**: sorteie as cinco rodadas e lance os placares. O próximo sorteio só libera com todos os placares da rodada atual.
3. Aba **Classificação**: classificação geral individual.
4. Aba **Telão**: visão para TV/projetor (tela cheia).

## Regras
- Torneio masculino, com cinco rodadas e quatro jogos por rodada.
- O sorteio de duplas e confrontos é totalmente aleatório em todas as rodadas.
- O algoritmo prioriza parceiros inéditos e evita repetir confrontos e adversários sempre que possível.
- São escalados até 16 jogadores por rodada. Com mais de 16 inscritos, os demais descansam em rodízio equilibrado.
- Pontuação: vitória = 3, empate = 1, derrota = 0.
- Desempate: pontos → saldo → pontos feitos → sorteio.
- Não há horários de início, término ou duração dos jogos.

## Dados
Ficam salvos no navegador (localStorage) do dispositivo que opera o torneio. Use **Exportar backup** ao fim de cada rodada.
