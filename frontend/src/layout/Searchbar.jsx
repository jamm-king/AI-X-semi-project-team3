import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/axios";

const sortDesc = (list) =>
  [...list].sort(
    (a, b) =>
      String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0),
  );

const Searchbar = () => {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(null);

  const searchbarRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if(!isOpen) return;

    const handleOutsideClick = (e) => {
      if(!searchbarRef.current?.contains(e.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [isOpen]);

  const { products, inbounds, outbounds, buyers, sellers } = items ?? {
    products: [],
    inbounds: [],
    outbounds: [],
    buyers: [],
    sellers: [],
  };

  const bounds = sortDesc([
    ...inbounds.map((i) => {
      return { ...i, kind: "inbound" };
    }),
    ...outbounds.map((o) => {
      return { ...o, kind: "outbound" };
    }),
  ]);
  const customers = [
    ...buyers.map((b) => {
      return { ...b, kind: "buyer" };
    }),
    ...sellers.map((s) => {
      return { ...s, kind: "seller" };
    }),
  ];

  const fetchData = async (keyword) => {
    const { data } = await api.get("/search", {
      params: { keyword },
    });
    const result = data?.data ?? data;
    if (
      !result ||
      !["products", "inbounds", "outbounds"].every((key) =>
        Array.isArray(result[key]),
      )
    ) {
      throw new Error("검색 응답 형식을 확인하세요.");
    }
    setItems(result);
  };

  const handleChange = (e) => {
    setIsOpen(true);
    setQuery(e.target.value);
    fetchData(e.target.value);
  };

  return (
    <div className="searchbar" ref={searchbarRef}>
      {/* 검색어 입력창 */}
      <input
        type="text"
        className="searchbar-input"
        placeholder="상품, 고객, 주문, 입출고 내역 검색"
        value={query}
        onChange={handleChange}
        onFocus={() => setIsOpen(true)}
        onClick={() => setIsOpen(true)}
      />
      {isOpen && query.trim() && (
        <div className="searchbar-autocomplete">
          {Boolean(products.length) && (
            <div className="autocomplete-header">
              <p>상품</p>
              <p className="header-cnt">{products.length}</p>
            </div>
          )}
          {Boolean(products.length) &&
            products.map((product) => (
              <Link
                key={product.id}
                className="autocomplete-row"
                to={`/products?id=${product.id}`}
                onClick={() => setIsOpen(false)}
              >
                <div className="autocomplete-text">{product.name}</div>
                <div className="autocomplete-qty">{product.qty}개</div>
              </Link>
            ))}
          {Boolean(bounds.length) && (
            <div className="autocomplete-header">
              <p>최근 출·입고</p>
              <p className="header-cnt">{bounds.length}</p>
            </div>
          )}
          {Boolean(bounds.length) &&
            bounds.map((bound) => (
              <Link
                key={`${bound.kind}-${bound.id}`}
                className="autocomplete-row"
                to={`/${bound.kind}s?id=${bound.id}`}
                onClick={() => setIsOpen(false)}
              >
                {bound.kind === "inbound" ? (
                  <>
                    <div className="autocomplete-type type-inbound">입고</div>
                    <div className="autocomplete-text">
                      {bound.seller?.name ?? "—"}·{bound.product.name} {bound.qty}개
                    </div>
                  </>
                ) : (
                  <>
                    <div className="autocomplete-type type-outbound">출고</div>
                    <div className="autocomplete-text">
                      {bound.buyer?.name ?? "—"}·{bound.product.name} {bound.qty}개
                    </div>
                  </>
                )}
                <div className="autocomplete-date">
                  {typeof bound.date === "string" ? bound.date.slice(0, 10) : "—"}
                </div>
              </Link>
            ))}
          {Boolean(customers.length) && (
            <div className="autocomplete-header">
              <p>거래처</p>
              <p className="header-cnt">{customers.length}</p>
            </div>
          )}
          {Boolean(customers.length) &&
            customers.map((customer) => (
              <Link
                key={`${customer.kind}-${customer.id}`}
                className="autocomplete-row"
                to={`/${customer.kind}s?id=${customer.id}`}
                onClick={() => setIsOpen(false)}
              >
                {customer.kind === "buyer" ? (
                  <div className="autocomplete-type type-outbound">판매처</div>
                ) : (
                  <div className="autocomplete-type type-inbound">매입처</div>
                )}
                <div className="autocomplete-text">{customer.name}</div>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
};

export default Searchbar;
