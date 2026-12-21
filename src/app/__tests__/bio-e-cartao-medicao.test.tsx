import { render, screen, fireEvent } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import LinkNaBio from "../link-na-bio/page";
import CartaoDeVisita from "../cartao-de-visita-digital/page";
import { desligarMedicao, enviados, ligarMedicao } from "../../test/medicao";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

type Pagina = {
  rota: string;
  Page: () => React.JSX.Element;
  ferramenta: string;
  criar: string;
  outra: string;
  perguntas: string[];
};

const PAGINAS: Pagina[] = [
  {
    rota: "/link-na-bio",
    Page: LinkNaBio,
    ferramenta: "link-na-bio",
    criar: "Criar minha página grátis",
    outra: "veja o cartão de visita digital",
    perguntas: [
      "É grátis?",
      "Preciso de conta?",
      "Posso mudar depois?",
      "Tem anúncio na minha página?",
    ],
  },
  {
    rota: "/cartao-de-visita-digital",
    Page: CartaoDeVisita,
    ferramenta: "cartao-de-visita",
    criar: "Criar meu cartão grátis",
    outra: "veja o link na bio",
    perguntas: [
      "É grátis?",
      "Como a pessoa salva meu contato?",
      "Preciso imprimir?",
      "Preciso de conta?",
    ],
  },
];
const JA_TENHO = "Já tenho conta na Unum";

// O jsdom não navega: o clique num link só dispara o evento, e o `preventDefault` evita o aviso de navegação.
function semNavegar(el: HTMLElement) {
  el.addEventListener("click", (e) => e.preventDefault());
  el.addEventListener("auxclick", (e) => e.preventDefault());
  return el;
}

describe("bio-e-cartao: medição e busca (S4)", () => {
  let sendBeacon: ReturnType<typeof ligarMedicao>;

  beforeEach(() => {
    sendBeacon = ligarMedicao();
  });
  afterEach(() => {
    desligarMedicao();
    vi.restoreAllMocks();
  });

  it.each(PAGINAS)(
    "[C23] $rota envia a visita de $ferramenta uma vez, mesmo re-renderizando",
    ({ Page, ferramenta }) => {
      const { rerender } = render(<Page />);
      rerender(<Page />);
      expect(enviados(sendBeacon)).toEqual([{ f: ferramenta, e: "visita" }]);
    },
  );

  const CASOS_DE_CONVITE = PAGINAS.flatMap((p) =>
    [p.criar, JA_TENHO].flatMap((botao) =>
      (["click", "auxclick"] as const).map(
        (gesto) => [p.rota, botao, gesto, p] as const,
      ),
    ),
  );

  it.each(CASOS_DE_CONVITE)(
    "[C24] %s: o %s com %s envia um convite da ferramenta",
    (_rota, botao, gesto, p) => {
      render(<p.Page />);
      const link = semNavegar(screen.getByRole("link", { name: botao }));
      if (gesto === "click") fireEvent.click(link);
      else
        fireEvent(
          link,
          new MouseEvent("auxclick", {
            bubbles: true,
            cancelable: true,
            button: 1,
          }),
        );
      expect(enviados(sendBeacon)).toEqual([
        { f: p.ferramenta, e: "visita" },
        { f: p.ferramenta, e: "convite" },
      ]);
    },
  );

  it.each(PAGINAS)(
    "[C25] $rota manda um convite só por carregamento, em qualquer botão e gesto",
    (p) => {
      render(<p.Page />);
      const criar = semNavegar(screen.getByRole("link", { name: p.criar }));
      const jaTenho = semNavegar(screen.getByRole("link", { name: JA_TENHO }));
      fireEvent.click(criar);
      fireEvent.click(criar);
      fireEvent.click(jaTenho);
      fireEvent(
        jaTenho,
        new MouseEvent("auxclick", {
          bubbles: true,
          cancelable: true,
          button: 1,
        }),
      );
      fireEvent(
        criar,
        new MouseEvent("auxclick", {
          bubbles: true,
          cancelable: true,
          button: 1,
        }),
      );
      expect(enviados(sendBeacon).filter((x) => x.e === "convite")).toEqual([
        { f: p.ferramenta, e: "convite" },
      ]);
      expect(enviados(sendBeacon)).toHaveLength(2);
    },
  );

  const CASOS_SEM_CONVITE = PAGINAS.flatMap((p) => [
    [p.rota, "clique direito no botão de criar", p] as const,
    [p.rota, 'clique direito em "Já tenho conta"', p] as const,
    [p.rota, "clique no título de uma pergunta", p] as const,
    [p.rota, "clique no link para a outra página", p] as const,
  ]);

  it.each(CASOS_SEM_CONVITE)(
    "[C26] %s: %s não envia convite",
    (_rota, caso, p) => {
      render(<p.Page />);
      const direito = (el: HTMLElement) =>
        fireEvent(
          semNavegar(el),
          new MouseEvent("auxclick", {
            bubbles: true,
            cancelable: true,
            button: 2,
          }),
        );
      if (caso.includes("de criar"))
        direito(screen.getByRole("link", { name: p.criar }));
      else if (caso.includes("Já tenho"))
        direito(screen.getByRole("link", { name: JA_TENHO }));
      else if (caso.includes("título"))
        fireEvent.click(screen.getByText(p.perguntas[0]));
      else {
        const outra = semNavegar(screen.getByRole("link", { name: p.outra }));
        fireEvent.click(outra);
        fireEvent(
          outra,
          new MouseEvent("auxclick", {
            bubbles: true,
            cancelable: true,
            button: 1,
          }),
        );
      }
      expect(enviados(sendBeacon)).toEqual([{ f: p.ferramenta, e: "visita" }]);
    },
  );

  it.each(PAGINAS)("[C27] $rota não grava nada no aparelho", (p) => {
    const local = vi.spyOn(Storage.prototype, "setItem");
    render(<p.Page />);
    p.perguntas.forEach((pergunta) =>
      fireEvent.click(screen.getByText(pergunta)),
    );
    fireEvent.click(semNavegar(screen.getByRole("link", { name: p.criar })));
    fireEvent.click(semNavegar(screen.getByRole("link", { name: JA_TENHO })));
    expect(local).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
  });

  it.each(["link-na-bio", "cartao-de-visita-digital"])(
    "[C28] o sitemap tem /%s, uma vez, mensal e 0.8",
    (rota) => {
      const xml = readFileSync(
        join(process.cwd(), "public/sitemap.xml"),
        "utf8",
      );
      const loc = `<loc>https://tools.unumpeople.com.br/${rota}</loc>`;
      expect(xml.split(loc)).toHaveLength(2);
      const bloco = xml.split("<url>").find((b) => b.includes(loc)) ?? "";
      expect(bloco).toContain("<changefreq>monthly</changefreq>");
      expect(bloco).toContain("<priority>0.8</priority>");
    },
  );
});
