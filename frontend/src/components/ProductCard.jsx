import React, { useState } from 'react';
import { formatKHR, formatUSD, getLang } from '../lib/store';
import { getProductSizeGroups } from '../lib/productSizes';
import { getProductCoverImage } from '../lib/productImages';
import { HeartIcon } from './Icons';

export default function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onOpenQuickView,
  lang: propLang,
}) {
  const lang = propLang || getLang();
  const [actionsVisible, setActionsVisible] = useState(false);

  const discPct =
    product.sale_price && product.sale_price < product.price
      ? Math.round(((product.price - product.sale_price) / product.price) * 100)
      : 0;
  const activePrice = product.sale_price || product.price;
  const sizeGroups = getProductSizeGroups(product);
  const coverImage = getProductCoverImage(product);

  return (
    <div
      className={`product-card animate-in ${actionsVisible ? 'product-actions-visible' : ''}`}
      onClick={() => setActionsVisible(true)}
    >
      <div className="product-card-img" onClick={() => onOpenQuickView(product)}>
        <img
          src={coverImage}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600&q=80';
          }}
        />

        {/* Discount Badge on top-left */}
        {discPct > 0 && <span className="discount-tag">-{discPct}%</span>}

        {/* Button with Text "NEW" on top-right beside Wishlist */}
        {product.isNew && (
          <span className="product-new-tag" aria-label="New Product">
            NEW
          </span>
        )}

        {/* Floating circular wishlist button on top-right */}
        <button
          type="button"
          className="wishlist-btn"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          title={isWishlisted ? (lang === 'km' ? 'ដកចេញពីបញ្ជីប្រាថ្នា' : 'Remove from wishlist') : (lang === 'km' ? 'បញ្ចូលក្នុងបញ្ជីប្រាថ្នា' : 'Add to wishlist')}
          aria-label={isWishlisted ? (lang === 'km' ? 'ដកចេញពីបញ្ជីប្រាថ្នា' : 'Remove from wishlist') : (lang === 'km' ? 'បញ្ចូលក្នុងបញ្ជីប្រាថ្នា' : 'Add to wishlist')}
        >
          <HeartIcon size={17} filled={isWishlisted} />
        </button>

        {/* Desktop hover quick view overlay */}
        <div className="product-card-actions">
          <button
            type="button"
            className="btn btn-product-view"
            onClick={(e) => {
              e.stopPropagation();
              onOpenQuickView(product);
            }}
            aria-label={lang === 'km' ? `មើលទំនិញ ${product.name}` : `View ${product.name}`}
          >
            <span>{lang === 'km' ? 'មើលរហ័ស' : 'Quick View'}</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="product-card-body">
        <div className="product-card-brand">{product.brand || 'Fashion Store KH'}</div>
        <div
          className="product-card-name"
          title={product.name}
          onClick={() => onOpenQuickView(product)}
        >
          {product.name}
        </div>

        <div className="product-card-price-row">
          <div className="product-card-price">
            <span className={`price-current ${product.sale_price ? 'price-sale' : ''}`}>
              {formatUSD(activePrice)}
            </span>
            {product.sale_price ? (
              <span className="price-original">{formatUSD(product.price)}</span>
            ) : null}
          </div>
          <span className="price-khr-pill">{formatKHR(activePrice)}</span>
        </div>

        {sizeGroups.length > 0 && (
          <div className="product-card-size-list" aria-label={lang === 'km' ? 'ទំហំដែលអាចជ្រើសរើស' : 'Available sizes'}>
            {sizeGroups.map((group) => (
              <div key={group.id} className="product-card-size-group">
                <span>{group.label}</span>
                <div>
                  {group.selected.map((value) => (
                    <span key={`${group.id}:${value}`}>{value}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

