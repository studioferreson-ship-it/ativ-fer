# Plano de Atualização de Versões: `ativ-fer`

Este plano define a estratégia de versionamento e deploy para o sistema de Gerenciamento de Atividades, estabelecendo o repositório GitHub (`ativ-fer`) como a "Origem Zero" (Source of Truth).

## 🚀 Estratégia de Lançamento (Linhagem Inicial)

Consideramos o estado atual como a fundação sólida do sistema.

| Versão | Data | Status | Descrição do Lote |
| :--- | :--- | :--- | :--- |
| **v1.0.0** | 06/04/2026 | **Em Deploy** | Lançamento Inicial (Migração do Netlify -> GitHub). Sistema funcional com Dashboard, Projetos e Equipe. |

## 📅 Ciclo de Evolução (Híbrido: Versão + Data)

A partir do deploy inicial no GitHub, as atualizações seguirão o formato: `v[Major].[Minor] - [YYYY-MM-DD]`.

### Regras de Incremento:
- **v1.x.0:** Grandes funcionalidades ou mudanças de interface (Ex: Novo gráfico, modo dark redesenhado).
- **v1.x.1:** Correções de bugs (Bugfixes) ou melhorias em textos/estilos menores.
- **v1.0.x - Data:** Metas alcançadas em datas específicas (Checkpoints).

## 🛠️ Fluxo de Trabalho (Workflow GitHub)

1.  **Desenvolvimento Local:** Realizamos as alterações na pasta local.
2.  **Validação de Qualidade:** Testamos no servidor local (`/preview start`).
3.  **Lançamento Oficial:**
    *   Atualizamos este documento com a nova versão e data no **Changelog**.
    *   Fazemos o upload (Push) para o repositório `ativ-fer`.
    *   O GitHub Pages atualiza automaticamente.

## 📝 Histórico de Versões (Changelog)

### v1.0.0 - 2026-04-06 (Hoje)
- **Migração:** Transição do host Netlify para GitHub Pages.
- **Estrutura:** Consolidação das pastas `css/`, `js/` e arquivos HTML.
- **Funcionalidade:** Conector Firebase Firestore ativo para persistência de dados.

---

## 🏗️ Próximas Fases Sugeridas

1.  **v1.1.0:** Revisão de Segurança (Tratamento das chaves do Firebase).
2.  **v1.2.0:** Implementação de Filtros Avançados e Relatórios em PDF otimizados.
3.  **v1.5.0:** Refatoração para Framework Moderno (Vite/Next.js) se desejado.

**Deseja aprovar este plano de ciclos ou quer ajustar a forma como as datas são exibidas?**
