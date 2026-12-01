#!/usr/bin/env python3
"""Genera la landing en es (raíz), en/ y pt/ desde una sola plantilla. Uso: python3 tools/build_landing.py"""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://fsoftt.github.io/billete/'

CSS = open(os.path.join(ROOT, 'tools', 'landing.css')).read()

TEMPLATE = open(os.path.join(ROOT, 'tools', 'landing.tpl.html')).read()

T = {
 'es': dict(
  dir='', url=BASE, og='assets/og.jpg', locale='es_CO',
  title='Billete · tu presupuesto proyectado, en el celular',
  desc='Billete proyecta tus ingresos, gastos, deudas y ahorro mes a mes durante el tiempo que elijas. Se instala como app, funciona sin conexión y tus datos no salen de tu dispositivo.',
  og_title='Billete · presupuesto proyectado', og_desc='Proyecta ingresos, gastos, deudas y ahorro. Instalable, sin conexión, privado.',
  nav_label='Principal', nav_feat='Funciones', nav_priv='Privacidad', nav_start='Cómo empezar', nav_install='Instalar', open_app='Abrir app',
  eyebrow_hero='Presupuesto personal · PWA', h1='Tu plata, <em>proyectada</em> mes a mes.',
  lead='Proyecta ingresos, gastos, deudas y ahorro, y mira desde hoy qué meses quedan en rojo, cuándo terminas de pagar y qué pasa si cambias algo.',
  cta_open='Abrir Billete →', cta_install='Instalarla en el celular', chips_label='Características',
  chip1='Sin cuenta', chip2='Funciona sin conexión', chip3='Datos solo en tu dispositivo', chip4='Gratis y de código abierto',
  alt_hero='Pantalla de resumen de Billete con ahorro, deuda, libre por mes y gráfica de barras',
  f_eyebrow='Funciones', f_h2='Lo que hacía tu Excel, pero en el bolsillo.',
  f_sub='Pensada para quien lleva su presupuesto en una hoja de cálculo y quiere algo más cómodo, sin perder el control de las cifras.',
  f1t='Proyecta el tiempo que quieras', f1p='Elige cuántos meses ver, de unos pocos a diez años. Una grilla editable de ingresos, gastos y ahorro: cambia un valor y aplícalo a un mes, a los siguientes o a un rango.',
  f2t='Alertas a tiempo', f2p='Te marca los meses en rojo o muy ajustados y las deudas que no bajan porque les falta un abono.',
  f3t='Deudas con fecha final', f3p='Saldo, avance y el mes exacto en que termina de pagarse cada deuda.',
  f4t='Escenarios', f4p='¿Y si abono más a la tarjeta? ¿Y si me suben el sueldo? ¿Y si termina el contrato? Compara contra tu plan sin tocar tus datos.',
  f5t='Prestaciones y liquidación', f5p='Cesantías, intereses, vacaciones y prima acumulados, y cuánto recibirías si el contrato termina.',
  f6t='Importa tu Excel', f6p='Carga tu archivo .xlsx de presupuesto; se lee en tu navegador y no se sube a ningún servidor.',
  g_eyebrow='Un vistazo', g_h2='Hecha para usarse con una mano.', g_label='Capturas de pantalla',
  g1a='Gráficas de saldo libre por mes y de ahorro frente a deuda', g1c='Gráficas', g1s='Cómo evolucionan tu ahorro y tu deuda',
  g2a='Grilla de presupuesto mensual editable', g2c='Presupuesto', g2s='Toca una celda para editarla',
  g3a='Tarjetas de deudas con barra de avance y fecha de pago', g3c='Deudas', g3s='Avance y fecha en que terminas',
  g4a='Comparación entre el plan actual y un escenario con abono extra', g4c='Simular', g4s='Plan actual vs. escenario',
  p_eyebrow='Privacidad', p_h2='Tus cifras no salen de tu celular.',
  p_sub='Billete no tiene servidor ni cuentas. Todo se guarda en tu navegador y lo puedes exportar o borrar cuando quieras.',
  p1='<strong>Sin registro.</strong> No pide correo, teléfono ni contraseña.', p2='<strong>Sin rastreo.</strong> No hay analíticas ni anuncios.',
  p3='<strong>Tu respaldo, tu control.</strong> Exporta una copia .json y restáurala en otro dispositivo.',
  s_eyebrow='Cómo empezar', s_h2='Listo en tres pasos.', s_sub='La primera vez verás datos de ejemplo para que explores sin miedo.',
  s1t='Importa tu Excel', s1p='En Ajustes, carga tu .xlsx. Billete detecta ingresos, gastos, deudas y prestaciones.',
  s2t='Revisa y ajusta', s2p='Confirma el primer mes, el sueldo y los descuentos. Edita lo que haga falta desde la grilla.',
  s3t='Simula y decide', s3p='Prueba abonos extra o cambios de sueldo y mira cuándo terminas de pagar.',
  i_eyebrow='Instalar', i_h2='Úsala como una app más.', i_sub='Se instala desde el navegador, ocupa muy poco y abre sin conexión.',
  i1t='Android · Chrome', i1p='Abre la app, toca el menú ⋮ y elige «Instalar app».',
  i2t='iPhone · Safari', i2p='Toca Compartir y luego «Añadir a pantalla de inicio».',
  i3t='Computador', i3p='En Chrome o Edge, usa el ícono de instalar en la barra de direcciones.',
  q_eyebrow='Preguntas', q_h2='Lo que suelen preguntar',
  q1='¿Las cifras están en pesos o en miles?', a1='En miles de pesos, como en la hoja de cálculo original: $1.000 equivale a $1.000.000. Así las tablas caben en el celular.',
  q2='¿Qué pasa si borro los datos del navegador?', a2='Se pierden, porque viven solo en tu dispositivo. Por eso conviene exportar una copia .json de vez en cuando desde Ajustes.',
  q3='¿Puedo usarla en el celular y en el computador a la vez?', a3='Sí, pero cada dispositivo guarda sus propios datos. Para pasarlos de uno a otro, exporta la copia en uno e impórtala en el otro.',
  q4='¿Mi archivo de Excel se sube a algún lado?', a4='No. Se lee dentro de tu navegador y nunca sale de tu dispositivo.',
  n_h2='Empieza hoy y mira lo que viene.', n_sub='Gratis, sin cuenta y en menos de un minuto.',
  made_by='© Billete · hecho por', more='Más proyectos', code='Código en GitHub',
  note_app='La app está en español.'),
 'en': dict(
  dir='en/', url=BASE+'en/', og='assets/og-en.jpg', locale='en_US',
  title='Billete · your projected budget, on your phone',
  desc='Billete projects your income, expenses, debts and savings month by month for as long as you choose. It installs as an app, works offline and your data never leaves your device.',
  og_title='Billete · projected budget', og_desc='Project income, expenses, debts and savings. Installable, offline, private.',
  nav_label='Main', nav_feat='Features', nav_priv='Privacy', nav_start='Get started', nav_install='Install', open_app='Open app',
  eyebrow_hero='Personal budget · PWA', h1='Your money, <em>projected</em> month by month.',
  lead='Project income, expenses, debts and savings, and see today which months go negative, when you finish paying and what happens if you change something.',
  cta_open='Open Billete →', cta_install='Install it on your phone', chips_label='Highlights',
  chip1='No account', chip2='Works offline', chip3='Data stays on your device', chip4='Free and open source',
  alt_hero='Billete summary screen with savings, debt, free per month and a bar chart',
  f_eyebrow='Features', f_h2='What your spreadsheet did, but in your pocket.',
  f_sub='Built for people who keep their budget in a spreadsheet and want something more comfortable, without losing control of the numbers.',
  f1t='Project as far as you want', f1p='Choose how many months to see, from a few up to ten years. An editable grid of income, expenses and savings: change a value and apply it to one month, the following ones or a range.',
  f2t='Early warnings', f2p='Flags months that go negative or are very tight, and debts that never go down because a payment is missing.',
  f3t='Debts with an end date', f3p='Balance, progress and the exact month each debt is paid off.',
  f4t='Scenarios', f4p='What if I pay more on the card? What if I get a raise? What if my contract ends? Compare against your plan without touching your data.',
  f5t='Benefits and severance', f5p='Accrued cesantías, interest, vacation and prima, and what you would receive if the contract ended.',
  f6t='Import your Excel', f6p='Load your budget .xlsx file; it is read in your browser and never uploaded to a server.',
  g_eyebrow='A quick look', g_h2='Made to use with one hand.', g_label='Screenshots',
  g1a='Charts of free balance per month and of savings versus debt', g1c='Charts', g1s='How your savings and debt evolve',
  g2a='Editable monthly budget grid', g2c='Budget', g2s='Tap a cell to edit it',
  g3a='Debt cards with a progress bar and payoff date', g3c='Debts', g3s='Progress and the date you finish',
  g4a='Comparison between the current plan and a scenario with an extra payment', g4c='Simulate', g4s='Current plan vs. scenario',
  p_eyebrow='Privacy', p_h2='Your numbers never leave your phone.',
  p_sub='Billete has no server and no accounts. Everything is stored in your browser and you can export or delete it whenever you want.',
  p1='<strong>No sign-up.</strong> It never asks for an email, phone or password.', p2='<strong>No tracking.</strong> No analytics and no ads.',
  p3='<strong>Your backup, your control.</strong> Export a .json copy and restore it on another device.',
  s_eyebrow='Get started', s_h2='Ready in three steps.', s_sub='The first time you will see sample data so you can explore freely.',
  s1t='Import your Excel', s1p='In Settings, load your .xlsx. Billete detects income, expenses, debts and benefits.',
  s2t='Review and adjust', s2p='Confirm the first month, salary and deductions. Edit anything you need from the grid.',
  s3t='Simulate and decide', s3p='Try extra payments or salary changes and see when you finish paying.',
  i_eyebrow='Install', i_h2='Use it like any other app.', i_sub='It installs from the browser, takes very little space and opens offline.',
  i1t='Android · Chrome', i1p='Open the app, tap the ⋮ menu and choose “Install app”.',
  i2t='iPhone · Safari', i2p='Tap Share and then “Add to Home Screen”.',
  i3t='Computer', i3p='In Chrome or Edge, use the install icon in the address bar.',
  q_eyebrow='FAQ', q_h2='Frequently asked questions',
  q1='Are the figures in pesos or in thousands?', a1='In thousands of pesos, like the original spreadsheet: 1,000 means 1,000,000. That way the tables fit on a phone.',
  q2='What happens if I clear my browser data?', a2='It is lost, because it lives only on your device. That is why it is worth exporting a .json copy from Settings now and then.',
  q3='Can I use it on my phone and computer at the same time?', a3='Yes, but each device keeps its own data. To move it, export the copy on one and import it on the other.',
  q4='Is my Excel file uploaded anywhere?', a4='No. It is read inside your browser and never leaves your device.',
  n_h2='Start today and see what is ahead.', n_sub='Free, no account and in under a minute.',
  made_by='© Billete · made by', more='More projects', code='Code on GitHub',
  note_app='The app is in Spanish.'),
 'pt': dict(
  dir='pt/', url=BASE+'pt/', og='assets/og-pt.jpg', locale='pt_BR',
  title='Billete · seu orçamento projetado, no celular',
  desc='O Billete projeta suas receitas, despesas, dívidas e economias mês a mês pelo tempo que você escolher. Instala como app, funciona offline e seus dados não saem do seu dispositivo.',
  og_title='Billete · orçamento projetado', og_desc='Projete receitas, despesas, dívidas e economias. Instalável, offline, privado.',
  nav_label='Principal', nav_feat='Recursos', nav_priv='Privacidade', nav_start='Como começar', nav_install='Instalar', open_app='Abrir app',
  eyebrow_hero='Orçamento pessoal · PWA', h1='Seu dinheiro, <em>projetado</em> mês a mês.',
  lead='Projete receitas, despesas, dívidas e economias, e veja desde já quais meses ficam no vermelho, quando você termina de pagar e o que acontece se mudar algo.',
  cta_open='Abrir o Billete →', cta_install='Instalar no celular', chips_label='Destaques',
  chip1='Sem conta', chip2='Funciona offline', chip3='Dados só no seu dispositivo', chip4='Grátis e de código aberto',
  alt_hero='Tela de resumo do Billete com economias, dívida, livre por mês e gráfico de barras',
  f_eyebrow='Recursos', f_h2='O que sua planilha fazia, mas no bolso.',
  f_sub='Pensado para quem mantém o orçamento em uma planilha e quer algo mais cômodo, sem perder o controle dos números.',
  f1t='Projete pelo tempo que quiser', f1p='Escolha quantos meses ver, de poucos até dez anos. Uma grade editável de receitas, despesas e economias: mude um valor e aplique a um mês, aos seguintes ou a um intervalo.',
  f2t='Alertas a tempo', f2p='Marca os meses no vermelho ou muito apertados e as dívidas que não diminuem por falta de um pagamento.',
  f3t='Dívidas com data final', f3p='Saldo, progresso e o mês exato em que cada dívida termina de ser paga.',
  f4t='Cenários', f4p='E se eu pagar mais no cartão? E se eu ganhar um aumento? E se o contrato acabar? Compare com seu plano sem mexer nos seus dados.',
  f5t='Benefícios e rescisão', f5p='Cesantías, juros, férias e prima acumulados, e quanto você receberia se o contrato terminasse.',
  f6t='Importe seu Excel', f6p='Carregue seu arquivo .xlsx de orçamento; ele é lido no seu navegador e não é enviado a nenhum servidor.',
  g_eyebrow='Uma olhada', g_h2='Feito para usar com uma mão.', g_label='Capturas de tela',
  g1a='Gráficos de saldo livre por mês e de economias versus dívida', g1c='Gráficos', g1s='Como evoluem suas economias e sua dívida',
  g2a='Grade editável do orçamento mensal', g2c='Orçamento', g2s='Toque em uma célula para editar',
  g3a='Cartões de dívidas com barra de progresso e data de pagamento', g3c='Dívidas', g3s='Progresso e data em que você termina',
  g4a='Comparação entre o plano atual e um cenário com pagamento extra', g4c='Simular', g4s='Plano atual vs. cenário',
  p_eyebrow='Privacidade', p_h2='Seus números não saem do seu celular.',
  p_sub='O Billete não tem servidor nem contas. Tudo fica no seu navegador e você pode exportar ou apagar quando quiser.',
  p1='<strong>Sem cadastro.</strong> Não pede e-mail, telefone nem senha.', p2='<strong>Sem rastreamento.</strong> Sem analytics nem anúncios.',
  p3='<strong>Seu backup, seu controle.</strong> Exporte uma cópia .json e restaure em outro dispositivo.',
  s_eyebrow='Como começar', s_h2='Pronto em três passos.', s_sub='Na primeira vez você verá dados de exemplo para explorar sem medo.',
  s1t='Importe seu Excel', s1p='Em Ajustes, carregue seu .xlsx. O Billete detecta receitas, despesas, dívidas e benefícios.',
  s2t='Revise e ajuste', s2p='Confirme o primeiro mês, o salário e os descontos. Edite o que precisar na grade.',
  s3t='Simule e decida', s3p='Teste pagamentos extras ou mudanças de salário e veja quando termina de pagar.',
  i_eyebrow='Instalar', i_h2='Use como qualquer outro app.', i_sub='Instala pelo navegador, ocupa muito pouco espaço e abre offline.',
  i1t='Android · Chrome', i1p='Abra o app, toque no menu ⋮ e escolha “Instalar app”.',
  i2t='iPhone · Safari', i2p='Toque em Compartilhar e depois em “Adicionar à Tela de Início”.',
  i3t='Computador', i3p='No Chrome ou no Edge, use o ícone de instalar na barra de endereços.',
  q_eyebrow='Perguntas', q_h2='Perguntas frequentes',
  q1='Os valores estão em pesos ou em milhares?', a1='Em milhares de pesos, como na planilha original: 1.000 equivale a 1.000.000. Assim as tabelas cabem no celular.',
  q2='O que acontece se eu apagar os dados do navegador?', a2='Eles se perdem, porque ficam só no seu dispositivo. Por isso vale exportar uma cópia .json em Ajustes de vez em quando.',
  q3='Posso usar no celular e no computador ao mesmo tempo?', a3='Sim, mas cada dispositivo guarda seus próprios dados. Para levar de um ao outro, exporte a cópia em um e importe no outro.',
  q4='Meu arquivo do Excel é enviado para algum lugar?', a4='Não. Ele é lido dentro do seu navegador e nunca sai do seu dispositivo.',
  n_h2='Comece hoje e veja o que vem pela frente.', n_sub='Grátis, sem conta e em menos de um minuto.',
  made_by='© Billete · feito por', more='Mais projetos', code='Código no GitHub',
  note_app='O app está em espanhol.'),
}

def langs(cur):
    items = [('es', 'ES', 'es'), ('en', 'EN', 'English'), ('pt', 'PT', 'Português')]
    out = []
    for code, label, name in items:
        href = {'es': '', 'en': 'en/', 'pt': 'pt/'}[code]
        rel = ('' if cur == 'es' else '../') + href
        rel = rel or './'
        cur_attr = ' aria-current="true"' if code == cur else ''
        out.append(f'<a href="{rel}" hreflang="{code}" lang="{code}"{cur_attr}>{label}</a>')
    return '<div class="langs" role="group" aria-label="Language">' + ''.join(out) + '</div>'

def render(code):
    d = dict(T[code]); R = '' if code == 'es' else '../'
    d.update(R=R, lang=code, langs=langs(code), css=CSS,
             hreflangs=''.join(f'<link rel="alternate" hreflang="{c}" href="{BASE}{p}">' for c, p in [('es', ''), ('en', 'en/'), ('pt', 'pt/')]) + f'<link rel="alternate" hreflang="x-default" href="{BASE}">')
    html = TEMPLATE
    html = re.sub(r'\{\{(\w+)\}\}', lambda m: d[m.group(1)], html)
    out = os.path.join(ROOT, d['dir'], 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w').write(html)
    print('escrito', os.path.relpath(out, ROOT))

if __name__ == '__main__':
    for c in T: render(c)
