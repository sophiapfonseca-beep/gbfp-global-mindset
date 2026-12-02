/** Apresentação do Mindset Global (texto da equipe GBFP). */
export default function Intro({ children }) {
  return (
    <div className="panel">
      <p>
        O mindset global, de acordo com Javidan &amp; Bowen (2013), é o conjunto de características e atributos
        individuais que ajudam um(a) gestor(a) a influenciar indivíduos, grupos e organizações em qualquer parte do
        mundo. Ele é composto por três dimensões:
      </p>
      <ul className="panel__list">
        <li>
          <strong>Capital intelectual:</strong> diz respeito ao conhecimento de negócios em seu setor de atuação, à
          capacidade analítica e ao conhecimento geral sobre outras culturas e acontecimentos ao redor do mundo.
        </li>
        <li>
          <strong>Capital emocional:</strong> diz respeito à paixão pela diversidade, ao gosto por aventura e por
          desafios e à autoconfiança, necessários para atuar em um ambiente global.
        </li>
        <li>
          <strong>Capital social:</strong> diz respeito à empatia com pessoas de outras culturas, à capacidade de
          desenvolver redes de relacionamento e conversar com pessoas com perspectivas diferentes.
        </li>
      </ul>
      {children}
    </div>
  );
}
