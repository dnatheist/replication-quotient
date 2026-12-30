export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <h1>About</h1>
      <p className="lede">
        Replication Quotient is a project by Alan Couch, a scientist in Australia with a PhD from the University of Canberra.
      </p>
      <p>
        The aim is to help authors improve science by making papers easier to replicate. The benchmark to date scores how well
        Materials and Methods support the Results. It is offered as a tool for drafts and published papers, with the limitations
        described on the How RQ works page.
      </p>
      <h2>Contact</h2>
      <p>
        A public contact address will be added here. Until then, this page is the placeholder for correspondence about the
        rubric, the site, or a correction to the benchmark notes.
      </p>
      <h2>Licences</h2>
      <p>
        Code is offered under the MIT licence. The rubric and documentation are offered under CC BY 4.0. Alan may change either
        licence before the public repository is released.
      </p>
    </>
  );
}
