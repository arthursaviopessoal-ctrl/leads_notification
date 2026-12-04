// Simula o Meta mandando um lead pro webhook local, no mesmo formato do Lead Ads.
// Uso:  node --env-file=.env.local scripts/meta-teste.mjs ["Nome do lead"]
// Se META_APP_SECRET estiver preenchido, assina o corpo igual o Meta faz.
// (As respostas vão junto no aviso; isso só é aceito com o servidor em modo desenvolvimento.)

import { createHmac } from "node:crypto";

const url = process.env.META_TESTE_URL || "http://localhost:3000/api/meta";
const nome = process.argv[2] || "Camila Rocha (teste Meta)";
const leadgenId = String(Date.now()) + String(Math.floor(Math.random() * 1000)).padStart(3, "0");

const aviso = {
  object: "page",
  entry: [
    {
      id: "123456789012345",
      time: Math.floor(Date.now() / 1000),
      changes: [
        {
          field: "leadgen",
          value: {
            leadgen_id: leadgenId,
            page_id: "123456789012345",
            form_id: "987654321",
            created_time: new Date().toISOString(),
            platform: "ig",
            ad_name: "Summit — Lançamento",
            field_data: [
              { name: "full_name", values: [nome] },
              { name: "phone_number", values: ["+5582999887766"] },
              { name: "email", values: ["camila@example.com"] },
              { name: "quanto_pretende_investir?", values: ["r$_1_a_1,5_mi"] },
              { name: "qual_empreendimento_te_interessa?", values: ["summit"] },
              { name: "vai_usar_financiamento?", values: ["sim"] },
            ],
          },
        },
      ],
    },
  ],
};

const corpo = JSON.stringify(aviso);
const headers = { "Content-Type": "application/json" };
const segredo = process.env.META_APP_SECRET?.trim();
if (segredo) headers["X-Hub-Signature-256"] = "sha256=" + createHmac("sha256", segredo).update(corpo).digest("hex");

const res = await fetch(url, { method: "POST", headers, body: corpo });
console.log(res.status, await res.text());
