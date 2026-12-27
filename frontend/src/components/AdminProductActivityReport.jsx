import React, { useEffect, useState } from 'react';
import { api, formatUSD } from '../lib/store';

function ProductReportItem({ name, sku, image, showSku = true }) {
  return (
    <span className="product-report-item">
      <span className="product-report-item-image">
        <span className="product-report-item-image-placeholder" aria-hidden="true" />
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={(event) => { event.currentTarget.style.display = 'none'; }}
          />
        )}
      </span>
      <span className="product-report-item-copy">
        <strong>{name}</strong>
        {showSku && sku && <small>{sku}</small>}
      </span>
    </span>
  );
}

function InventoryActivityReport({ title, activities, emptyMessage, t }) {
  return (
    <section className="product-report-table-card">
      <h5>{title}</h5>
      <div className="product-report-table-wrap">
        <table className="product-report-table">
          <thead>
            <tr>
              <th>{t.reportDate}</th>
              <th>{t.reportProduct}</th>
              <th>{t.reportUnits}</th>
              <th>{t.reportReference}</th>
            </tr>
          </thead>
          <tbody>
            {activities.length ? activities.map((activity, index) => (
              <tr key={`${activity.date}-${activity.sku}-${activity.reference}-${index}`}>
                <td>{activity.date}</td>
                <td>
                  <ProductReportItem
                    name={activity.product_name}
                    sku={activity.sku}
                    image={activity.product_image}
                  />
                </td>
                <td>{Number(activity.quantity || 0).toLocaleString()}</td>
                <td>{activity.reference || '—'}</td>
              </tr>
            )) : (
              <tr><td colSpan="4" className="product-report-empty">{emptyMessage}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function localDateInputValue() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

export default function AdminProductActivityReport({ adminAuthorized, t }) {
  const [dateFrom, setDateFrom] = useState(localDateInputValue);
  const [dateTo, setDateTo] = useState(localDateInputValue);
  const [appliedDates, setAppliedDates] = useState(() => {
    const today = localDateInputValue();
    return { from: today, to: today };
  });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!adminAuthorized) return undefined;

    let cancelled = false;
    const loadReport = async () => {
      setLoading(true);
      setError('');
      const query = new URLSearchParams({
        date_from: appliedDates.from,
        date_to: appliedDates.to,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      });
      const result = await api.get(`/admin/reports/product-activity?${query.toString()}`);
      if (cancelled) return;

      if (result.ok && result.data) {
        setReport(result.data);
      } else {
        setReport(null);
        setError(t.productReportLoadFailed);
      }
      setLoading(false);
    };

    loadReport().catch(() => {
      if (!cancelled) {
        setReport(null);
        setError(t.productReportLoadFailed);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [adminAuthorized, appliedDates, t.productReportLoadFailed]);

  const applyDates = (event) => {
    event.preventDefault();
    if (!dateFrom || !dateTo || dateFrom > dateTo) {
      setReport(null);
      setError(t.invalidProductReportDates);
      return;
    }

    setAppliedDates({ from: dateFrom, to: dateTo });
  };

  const summary = report?.summary || {};
  const stockInActivities = (report?.inventory_activity || []).filter((activity) => activity.type === 'stock_in');
  const damagedActivities = (report?.inventory_activity || []).filter((activity) => activity.type === 'damaged');

  return (
    <section className="product-activity-report" aria-labelledby="product-activity-title">
      <div className="product-activity-header">
        <div>
          <h4 id="product-activity-title">{t.productActivityTitle}</h4>
          <p>{t.productActivitySubtitle}</p>
        </div>
        <form className="product-report-filters" onSubmit={applyDates}>
          <label>
            <span>{t.dateFrom}</span>
            <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          </label>
          <label>
            <span>{t.dateTo}</span>
            <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          </label>
          <button type="submit" className="btn-luxury-action-pill is-primary" disabled={loading}>
            {t.applyDateFilter}
          </button>
        </form>
      </div>
      <p className="product-report-scope">{t.productReportScope}</p>

      {error && <div className="product-report-error" role="alert">{error}</div>}
      {loading ? (
        <div className="product-report-empty" role="status">{t.loadingProductReport}</div>
      ) : report ? (
        <>
          <div className="product-report-metrics">
            <div className="product-report-metric is-units">
              <span>{t.unitsSold}</span>
              <strong>{Number(summary.units_sold || 0).toLocaleString()}</strong>
              <small>{Number(summary.orders_count || 0).toLocaleString()} {t.ordersRecorded.toLowerCase()}</small>
            </div>
            <div className="product-report-metric is-sales">
              <span>{t.totalSales}</span>
              <strong>{formatUSD(Number(summary.total_sales || 0))}</strong>
              <small>{t.reportSales}</small>
            </div>
            <div className="product-report-metric is-stock-in">
              <span>{t.stockInQuantity}</span>
              <strong>{Number(summary.stock_in_quantity || 0).toLocaleString()}</strong>
              <small>{t.reportUnits}</small>
            </div>
            <div className="product-report-metric is-damaged">
              <span>{t.damagedQuantity}</span>
              <strong>{Number(summary.damaged_quantity || 0).toLocaleString()}</strong>
              <small>{t.reportUnits}</small>
            </div>
          </div>

          <div className="product-report-tables is-product-sales">
            <section className="product-report-table-card">
              <h5>{t.productsSoldTitle}</h5>
              <div className="product-report-table-wrap">
                <table className="product-report-table">
                  <thead>
                    <tr>
                      <th>{t.reportProduct}</th>
                      <th>{t.reportSku}</th>
                      <th>{t.reportUnits}</th>
                      <th>{t.reportSales}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.products_sold?.length ? report.products_sold.map((product) => (
                      <tr key={product.sku || product.product_name}>
                        <td>
                          <ProductReportItem
                            name={product.product_name}
                            image={product.product_image}
                            showSku={false}
                          />
                        </td>
                        <td>{product.sku || '—'}</td>
                        <td>{Number(product.units_sold || 0).toLocaleString()}</td>
                        <td>{formatUSD(Number(product.sales_total || 0))}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan="4" className="product-report-empty">{t.noProductsSold}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="product-report-tables is-inventory-activity">
            <InventoryActivityReport
              title={t.stockInReportTitle || t.stockInQuantity}
              activities={stockInActivities}
              emptyMessage={t.noStockInActivity || t.noInventoryActivity}
              t={t}
            />
            <InventoryActivityReport
              title={t.damagedStockReportTitle || t.damagedQuantity}
              activities={damagedActivities}
              emptyMessage={t.noDamagedActivity || t.noInventoryActivity}
              t={t}
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
