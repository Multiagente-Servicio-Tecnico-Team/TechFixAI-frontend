import { useNavigate } from "react-router-dom";
import { BackLink } from "../../shared/ui/ui.jsx";
import SalesQuoteForm from "./SalesQuoteForm.jsx";

export default function SalesQuoteCreate() {
  const navigate = useNavigate();
  const returnToSales = () => navigate("/taller/ventas");
  return <div className="page commerce-page">
    <BackLink to="/taller/ventas">Volver a Ventas y pagos</BackLink>
    <div className="page-head"><div><p className="kicker">Administracion</p><h1 className="title">Nueva cotizacion de venta</h1><p className="muted">Registra los articulos o conceptos que ofreceras al cliente.</p></div></div>
    <SalesQuoteForm onCreated={returnToSales} onCancel={returnToSales} />
  </div>;
}
