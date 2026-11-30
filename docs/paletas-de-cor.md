# Paletas de cor do frontend

O app tem duas paletas de marca, cada uma com tema claro e escuro:

| Paleta | Cor da marca | Onde vive |
|---|---|---|
| `teal` (Verde, **padrão**) | `#00bfa5` | `frontend/src/styles/palettes.css` |
| `indigo` (Índigo) | `#4f5bc2` | `frontend/src/index.css` (`:root` e `.dark`) |

## Trocar de paleta

Edite **uma linha** em `frontend/vite.config.ts`:

```ts
const PALETTE = ... ?? 'teal'   // troque 'teal' por 'indigo' (ou o contrário)
```

Isso muda de uma vez só:

- `<html data-palette="...">` (ativa os tokens `--ff-*` da paleta);
- favicon, ícone do iPhone e ícones do app (`frontend/public/brand/<paleta>/`);
- a cor inicial da barra do navegador (`theme-color`).

Para testar sem editar o arquivo: `VITE_PALETTE=indigo npm run dev` (PowerShell: `$env:VITE_PALETTE="indigo"; npm run dev`).

## Como as paletas são organizadas

- Os componentes só usam tokens (`var(--ff-brand)`, `var(--ff-brand-ink)`, `var(--ff-bg-card)`...). Nenhuma cor de marca fixa fora do CSS.
- `--ff-brand`: preenchimentos (botões, selos, barras). `--ff-on-brand`: texto sobre o preenchimento.
- `--ff-brand-ink`: **texto e ícones** na cor da marca. No Verde, `#00bfa5` sobre fundo claro tem pouco contraste (2,3:1), por isso o texto usa um verde mais escuro no tema claro.
- Cores com significado financeiro (receita, despesa, pendente, agendado, transferência) são iguais nas duas paletas.

## Criar uma terceira paleta

1. Copie os dois blocos de `frontend/src/styles/palettes.css` (claro e escuro) trocando `data-palette='teal'` pelo novo nome.
2. Crie `frontend/public/brand/<nome>/` com `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` e `icon-512.png`.
3. Inclua o nome no tipo `PALETTE` e em `LIGHT_BASE` de `frontend/vite.config.ts`.
