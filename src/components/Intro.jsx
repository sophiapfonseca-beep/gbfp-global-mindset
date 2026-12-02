/** Global Mindset introduction (GBFP team text). */
export default function Intro({ children }) {
  return (
    <div className="panel">
      <p>
        According to Javidan &amp; Bowen (2013), global mindset is the set of individual characteristics and attributes
        that help a manager influence individuals, groups and organisations anywhere in the world. It is made up of
        three dimensions:
      </p>
      <ul className="panel__list">
        <li>
          <strong>Intellectual capital:</strong> business knowledge of your industry, analytical capacity, and general
          knowledge of other cultures and of events around the world.
        </li>
        <li>
          <strong>Emotional capital:</strong> passion for diversity, a taste for adventure and challenge, and the
          self-confidence needed to operate in a global environment.
        </li>
        <li>
          <strong>Social capital:</strong> empathy with people from other cultures, the ability to build networks, and
          to engage in conversation with people who hold different perspectives.
        </li>
      </ul>
      {children}
    </div>
  );
}
