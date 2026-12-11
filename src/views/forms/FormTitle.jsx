// the centered heading every form page starts with
export default function FormTitle({ children, marginTop = "140px" }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        paddingBottom: "40px",
        marginTop,
      }}
    >
      <div className="title-wrapper1">
        <h1 className="form-title1">{children}</h1>
      </div>
    </div>
  );
}
