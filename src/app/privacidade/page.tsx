// Política de privacidade pública. O Meta exige esse link pra colocar o app em modo "Ao vivo".
// Revise os dados de contato antes de usar.

export const metadata = { title: "Política de privacidade — Leads Iago" };

export default function Privacidade() {
  return (
    <main className="flex-1 bg-bg px-4 py-10">
      <article className="mx-auto max-w-2xl space-y-5 rounded-[24px] bg-panel p-6 text-[15px] leading-relaxed text-ink sm:p-10">
        <header>
          <p className="eyebrow">Leads Iago</p>
          <h1 className="mt-1 text-2xl font-semibold">Política de privacidade</h1>
          <p className="mt-1 text-sm text-muted">Última atualização: dezembro de 2026</p>
        </header>

        <p>
          Este sistema é usado pelo corretor Iago para organizar o atendimento de pessoas interessadas em imóveis que
          preenchem formulários em anúncios no Facebook e no Instagram.
        </p>

        <h2 className="pt-2 text-lg font-semibold">Quais dados recebemos</h2>
        <p>
          Apenas o que a pessoa informa no formulário do anúncio: nome, telefone, e-mail (quando pedido) e as respostas
          sobre o imóvel de interesse e a faixa de investimento.
        </p>

        <h2 className="pt-2 text-lg font-semibold">Para que usamos</h2>
        <p>
          Exclusivamente para entrar em contato com a pessoa sobre o imóvel que ela pediu informações e acompanhar esse
          atendimento. Os dados não são vendidos nem compartilhados com terceiros para outras finalidades.
        </p>

        <h2 className="pt-2 text-lg font-semibold">Onde ficam guardados</h2>
        <p>
          Em um banco de dados protegido, acessível somente pelo corretor responsável mediante senha. Avisos de novos
          contatos podem ser enviados ao próprio corretor pelo Telegram.
        </p>

        <h2 className="pt-2 text-lg font-semibold">Seus direitos</h2>
        <p>
          Conforme a Lei Geral de Proteção de Dados (LGPD), você pode pedir a qualquer momento para ver, corrigir ou
          apagar seus dados. Basta responder à mensagem que recebeu do corretor pedindo a exclusão, e ela será feita.
        </p>
      </article>
    </main>
  );
}
