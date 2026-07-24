/* Admin Panel Controller - Direct Text Input Fields for Product ID & Warehouse ID */

const AdminManager = {
  activeTab: 'dashboard',

  compressImageFile(file, maxWidth = 120, maxHeight = 120) {
    return new Promise((resolve) => {
      if (!file) {
        resolve('');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.6);
          resolve(compressedDataUrl);
        };
        img.onerror = () => resolve('');
        img.src = event.target.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  },

  async renderAdminView() {
    const container = document.getElementById('admin-view-container');
    if (!container) return;

    if (!Auth.requireAdmin()) return;

    container.innerHTML = `
      <div class="admin-layout">
        <div class="admin-sidebar">
          <h4 style="font-weight: 900; color: var(--primary); font-size: 1.2rem; margin-bottom: 0.5rem;">⚡ QuickO Admin</h4>
          
          <div class="admin-sidebar-title">Main Menu</div>
          <div class="admin-nav-item ${this.activeTab === 'dashboard' ? 'active' : ''}" onclick="AdminManager.switchTab('dashboard')">
            📊 Overview
          </div>
          <div class="admin-nav-item ${this.activeTab === 'products' ? 'active' : ''}" onclick="AdminManager.switchTab('products')">
            📦 Products Catalog
          </div>
          <div class="admin-nav-item ${this.activeTab === 'categories' ? 'active' : ''}" onclick="AdminManager.switchTab('categories')">
            🏷️ Categories & Brands
          </div>
          <div class="admin-nav-item ${this.activeTab === 'inventory' ? 'active' : ''}" onclick="AdminManager.switchTab('inventory')">
            🏬 Warehouse Inventory
          </div>
          <div class="admin-nav-item ${this.activeTab === 'orders' ? 'active' : ''}" onclick="AdminManager.switchTab('orders')">
            🛒 Customer Orders
          </div>
          <div class="admin-nav-item ${this.activeTab === 'users' ? 'active' : ''}" onclick="AdminManager.switchTab('users')">
            👥 User Accounts
          </div>
        </div>

        <div class="admin-main-card" id="admin-main-content">
          <div style="text-align: center; padding: 2rem;">Loading admin dashboard...</div>
        </div>
      </div>
    `;

    this.switchTab(this.activeTab);
  },

  async switchTab(tabName) {
    if (!Auth.requireAdmin()) return;

    this.activeTab = tabName;
    const content = document.getElementById('admin-main-content');
    if (!content) return;

    document.querySelectorAll('.admin-nav-item').forEach(item => {
      item.classList.remove('active');
    });

    switch (tabName) {
      case 'products':
        await this.renderProductsTab(content);
        break;
      case 'categories':
        await this.renderCategoriesTab(content);
        break;
      case 'inventory':
        await this.renderInventoryTab(content);
        break;
      case 'orders':
        await this.renderOrdersTab(content);
        break;
      case 'users':
        await this.renderUsersTab(content);
        break;
      case 'dashboard':
      default:
        await this.renderDashboardTab(content);
        break;
    }
  },

  // 1. Dashboard Overview
  async renderDashboardTab(container) {
    let products = [], orders = [], inventory = [];

    try { products = await API.getProducts(); } catch (e) { products = []; }
    try { orders = await API.adminGetAllOrders(); } catch (e) { orders = []; }
    try { inventory = await API.getAllInventory(); } catch (e) { inventory = []; }

    const revenue = orders.reduce((sum, o) => sum + (parseFloat(o.total_amount || o.totalAmount || 0)), 0);

    container.innerHTML = `
      <h2 style="font-weight: 800; font-size: 1.5rem; margin-bottom: 1.5rem;">Dashboard Overview</h2>

      <div class="metrics-grid">
        <div class="metric-card">
          <div class="metric-icon">📦</div>
          <div>
            <div class="metric-value">${products.length}</div>
            <div class="metric-label">Products in Catalog</div>
          </div>
        </div>

        <div class="metric-card">
          <div class="metric-icon">🏬</div>
          <div>
            <div class="metric-value">${inventory.length}</div>
            <div class="metric-label">Warehouse Inventory Stock</div>
          </div>
        </div>

        <div class="metric-card">
          <div class="metric-icon">🛒</div>
          <div>
            <div class="metric-value">${orders.length}</div>
            <div class="metric-label">Customer Orders</div>
          </div>
        </div>

        <div class="metric-card">
          <div class="metric-icon">💰</div>
          <div>
            <div class="metric-value">${Utils.formatCurrency(revenue)}</div>
            <div class="metric-label">Total Sales Revenue</div>
          </div>
        </div>
      </div>

      <h3 style="font-weight: 800; font-size: 1.15rem; margin-bottom: 1rem;">Recent Orders</h3>
      ${orders.length === 0 ? `<p style="color: var(--medium-gray);">No customer orders recorded yet.</p>` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Address</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${orders.slice(0, 5).map(o => `
                <tr>
                  <td><strong>#${o.id}</strong></td>
                  <td>${o.delivery_address || 'Address'}</td>
                  <td>${Utils.formatCurrency(o.total_amount || 0)}</td>
                  <td><span class="badge badge-confirmed">${o.order_status || 'Pending'}</span></td>
                  <td><button class="btn btn-outline btn-sm" onclick="AdminManager.switchTab('orders')">Manage</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  },

  // 2. Products Catalog Tab
  async renderProductsTab(container) {
    let products = [];
    try {
      products = await API.getProducts();
    } catch (e) {
      products = [];
    }

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
        <h2 style="font-weight: 800; font-size: 1.5rem;">Products Database (${products.length})</h2>
        <button class="btn btn-primary" onclick="AdminManager.openAddProductModal()">+ Add New Product to DB</button>
      </div>

      ${products.length === 0 ? `<p style="color: var(--medium-gray);">No products found in Product Service database.</p>` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Product ID (UUID)</th>
                <th>Name</th>
                <th>Brand ID</th>
                <th>Category ID</th>
                <th>Price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${products.map(rawP => {
                const p = ProductManager.normalizeProduct(rawP);
                return `
                  <tr>
                    <td><img src="${p.image}" style="width: 40px; height: 40px; object-fit: contain; border-radius: 4px;" /></td>
                    <td><small style="user-select: all; cursor: pointer; background: var(--light-gray); padding: 2px 6px; border-radius: 4px;" title="Click to copy">${p.id}</small></td>
                    <td><strong>${p.name}</strong></td>
                    <td><small>${p.brand}</small></td>
                    <td><small>${p.category}</small></td>
                    <td>${Utils.formatCurrency(p.price)}</td>
                    <td>
                      <button class="btn btn-outline btn-sm" onclick="AdminManager.deleteProduct('${p.id}')" style="color: var(--status-cancelled); border-color: var(--status-cancelled);">Delete</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  },

  async openAddProductModal() {
    let categories = [], brands = [];
    try { categories = await API.getCategories(); } catch (e) {}
    try { brands = await API.getBrands(); } catch (e) {}

    const modal = document.getElementById('order-detail-modal');
    const modalContent = document.getElementById('order-detail-modal-body');
    if (!modal || !modalContent) return;

    modalContent.innerHTML = `
      <h3 style="font-weight: 800; font-size: 1.3rem; margin-bottom: 0.5rem;">Add New Product (POST /api/v1/products)</h3>
      <p style="font-size: 0.85rem; color: var(--medium-gray); margin-bottom: 1.25rem;">Inserts a new product into Product Service PostgreSQL/SQLite database.</p>

      <form id="admin-add-product-form">
        <div class="form-group">
          <label class="form-label">Product Name *</label>
          <input type="text" id="admin-p-name" class="form-control" placeholder="e.g. Fresh Organic Apples 1kg" required />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <label class="form-label">Category ID *</label>
              <button type="button" style="background: none; border: none; color: var(--primary); font-weight: 800; font-size: 0.75rem; cursor: pointer;" onclick="AdminManager.openAddCategoryModal()">+ Add Category</button>
            </div>
            <input type="text" id="admin-p-category" class="form-control" list="categories-datalist" placeholder="Type or paste Category UUID" required />
            <datalist id="categories-datalist">
              ${categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
            </datalist>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <label class="form-label">Brand ID *</label>
              <button type="button" style="background: none; border: none; color: var(--primary); font-weight: 800; font-size: 0.75rem; cursor: pointer;" onclick="AdminManager.openAddBrandModal()">+ Add Brand</button>
            </div>
            <input type="text" id="admin-p-brand" class="form-control" list="brands-datalist" placeholder="Type or paste Brand UUID" required />
            <datalist id="brands-datalist">
              ${brands.map(b => `<option value="${b.id}">${b.name}</option>`).join('')}
            </datalist>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
          <div class="form-group">
            <label class="form-label">Selling Price (₹) *</label>
            <input type="number" step="0.01" id="admin-p-price" class="form-control" placeholder="120.00" required />
          </div>

          <div class="form-group">
            <label class="form-label">MRP (₹) *</label>
            <input type="number" step="0.01" id="admin-p-mrp" class="form-control" placeholder="150.00" required />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Upload Product Photo File 📁</label>
          <input type="file" id="admin-p-image-file" class="form-control" accept="image/*" />
        </div>

        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="admin-p-desc" class="form-control" rows="2" placeholder="Product details..."></textarea>
        </div>

        <button type="submit" class="btn btn-primary btn-block" style="padding: 0.85rem;">Save Product to Database</button>
      </form>
    `;

    modal.classList.add('active');

    const form = document.getElementById('admin-add-product-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('admin-p-name').value.trim();
        const category_id = document.getElementById('admin-p-category').value.trim();
        const brand_id = document.getElementById('admin-p-brand').value.trim();
        const price = parseFloat(document.getElementById('admin-p-price').value);
        const mrp = parseFloat(document.getElementById('admin-p-mrp').value);
        const description = document.getElementById('admin-p-desc').value.trim();
        const imageFileInput = document.getElementById('admin-p-image-file');

        if (!category_id || !brand_id) {
          Utils.showToast('Please enter valid Category ID and Brand ID', 'warning');
          return;
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.innerText = 'Inserting into Product Service Database...';

        try {
          const newProduct = await API.adminCreateProduct({
            name,
            category_id,
            brand_id,
            price,
            mrp,
            description
          });

          if (imageFileInput && imageFileInput.files && imageFileInput.files[0] && newProduct && newProduct.id) {
            try {
              await API.adminUploadProductImage(newProduct.id, imageFileInput.files[0]);
              Utils.showToast('Product image uploaded!', 'info');
            } catch (imgErr) {
              console.warn('Image upload error:', imgErr.message);
            }
          }

          Utils.showToast(`Product "${name}" inserted into database!`, 'success');
          modal.classList.remove('active');
          this.switchTab('products');
        } catch (err) {
          Utils.showToast(`Product Service Error: ${err.message}`, 'error');
        } finally {
          submitBtn.disabled = false;
          submitBtn.innerText = 'Save Product to Database';
        }
      };
    }
  },

  async deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product from the database?')) return;
    try {
      await API.adminDeleteProduct(id);
      Utils.showToast('Product deleted from database', 'info');
      this.switchTab('products');
    } catch (e) {
      Utils.showToast(`Delete Error: ${e.message}`, 'error');
    }
  },

  // 3. Categories & Brands Tab
  async renderCategoriesTab(container) {
    let categories = [], brands = [];
    try { categories = await API.getCategories(); } catch (e) {}
    try { brands = await API.getBrands(); } catch (e) {}

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
        <h2 style="font-weight: 800; font-size: 1.5rem;">Categories & Brands Database</h2>
        <div style="display: flex; gap: 10px;">
          <button class="btn btn-primary btn-sm" onclick="AdminManager.openAddCategoryModal()">+ Add Category to DB</button>
          <button class="btn btn-primary btn-sm" onclick="AdminManager.openAddBrandModal()">+ Add Brand to DB</button>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; margin-bottom: 2rem;">
        <div style="background: var(--light-gray); padding: 1.25rem; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
          <h4 style="font-weight: 800; margin-bottom: 0.5rem; color: var(--dark);">➕ Create Category (POST /categories)</h4>
          <form id="inline-create-category-form">
            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.8rem;">Category Name *</label>
              <input type="text" id="inline-c-name" class="form-control" placeholder="Category Name (e.g. Dairy & Eggs)" required />
            </div>

            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.8rem;">Upload Category Photo File 📁</label>
              <input type="file" id="inline-c-image-file" class="form-control" accept="image/*" />
            </div>

            <button type="submit" class="btn btn-primary btn-block btn-sm">Upload Photo & Insert Category into DB</button>
          </form>
        </div>

        <div style="background: var(--light-gray); padding: 1.25rem; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
          <h4 style="font-weight: 800; margin-bottom: 0.5rem; color: var(--dark);">➕ Create Brand (POST /brands)</h4>
          <form id="inline-create-brand-form">
            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.8rem;">Brand Name *</label>
              <input type="text" id="inline-b-name" class="form-control" placeholder="Brand Name (e.g. Mother Dairy)" required />
            </div>
            <button type="submit" class="btn btn-primary btn-block btn-sm">Insert Brand into DB</button>
          </form>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
        <div>
          <h3 style="font-weight: 800; margin-bottom: 1rem;">Categories Table (${categories.length})</h3>
          <div class="admin-table-wrapper">
            <table class="admin-table">
              <thead><tr><th>Image</th><th>ID (UUID)</th><th>Name</th><th>Action</th></tr></thead>
              <tbody>
                ${categories.length === 0 ? '<tr><td colspan="4">No categories found in database.</td></tr>' : categories.map(c => `
                  <tr>
                    <td><img src="${c.image_url || c.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=100'}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;" /></td>
                    <td><small style="user-select: all; cursor: pointer; background: var(--light-gray); padding: 2px 4px; border-radius: 4px;" title="Click to copy">${c.id}</small></td>
                    <td><strong>${c.name}</strong></td>
                    <td><button class="btn btn-outline btn-sm" onclick="AdminManager.deleteCategory('${c.id}')" style="color: var(--status-cancelled); border-color: var(--status-cancelled);">Delete</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 style="font-weight: 800; margin-bottom: 1rem;">Brands Table (${brands.length})</h3>
          <div class="admin-table-wrapper">
            <table class="admin-table">
              <thead><tr><th>ID (UUID)</th><th>Brand Name</th><th>Action</th></tr></thead>
              <tbody>
                ${brands.length === 0 ? '<tr><td colspan="3">No brands found in database.</td></tr>' : brands.map(b => `
                  <tr>
                    <td><small style="user-select: all; cursor: pointer; background: var(--light-gray); padding: 2px 4px; border-radius: 4px;" title="Click to copy">${b.id}</small></td>
                    <td><strong>${b.name}</strong></td>
                    <td><button class="btn btn-outline btn-sm" onclick="AdminManager.deleteBrand('${b.id}')" style="color: var(--status-cancelled); border-color: var(--status-cancelled);">Delete</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const catForm = document.getElementById('inline-create-category-form');
    if (catForm) {
      catForm.onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('inline-c-name').value.trim();
        const fileInput = document.getElementById('inline-c-image-file');
        
        let image_url = '';
        if (fileInput && fileInput.files && fileInput.files[0]) {
          image_url = await this.compressImageFile(fileInput.files[0], 120, 120);
        }

        try {
          await API.adminCreateCategory({ name, image_url });
          Utils.showToast(`Category "${name}" with uploaded photo inserted into DB!`, 'success');
          this.switchTab('categories');
          if (window.HomeManager) window.HomeManager.loadCategoriesAndBrands();
        } catch (err) {
          Utils.showToast(`Category Creation Error: ${err.message}`, 'error');
        }
      };
    }

    const brandForm = document.getElementById('inline-create-brand-form');
    if (brandForm) {
      brandForm.onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('inline-b-name').value.trim();
        try {
          await API.adminCreateBrand({ name });
          Utils.showToast(`Brand "${name}" created in database!`, 'success');
          this.switchTab('categories');
          if (window.HomeManager) window.HomeManager.loadCategoriesAndBrands();
        } catch (err) {
          Utils.showToast(`Brand Creation Error: ${err.message}`, 'error');
        }
      };
    }
  },

  // 4. Warehouse Inventory Stock Management Tab with Editable Input Fields
  async renderInventoryTab(container) {
    let inventory = [];
    try { inventory = await API.getAllInventory(); } catch (e) { inventory = []; }

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
        <h2 style="font-weight: 800; font-size: 1.5rem;">Warehouse Stock Inventory (${inventory.length})</h2>
        <button class="btn btn-primary" onclick="AdminManager.openAddInventoryModal()">+ Assign Stock (POST /inventory)</button>
      </div>

      ${inventory.length === 0 ? `<p style="color: var(--medium-gray);">No stock records found in Inventory Service database.</p>` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Inventory ID</th>
                <th>Product ID (UUID)</th>
                <th>Warehouse ID</th>
                <th>Total Stock</th>
                <th>Reserved Stock</th>
                <th>Available Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${inventory.map(item => `
                <tr>
                  <td><small style="user-select: all;">#${item.id}</small></td>
                  <td><strong style="user-select: all;">${item.product_id}</strong></td>
                  <td>🏬 <strong style="user-select: all;">${item.warehouse_id}</strong></td>
                  <td><span class="badge badge-confirmed">${item.quantity || 0}</span></td>
                  <td><span class="badge badge-pending">${item.reserved_quantity || 0}</span></td>
                  <td><strong style="color: var(--primary);">${item.available_quantity !== undefined ? item.available_quantity : (item.quantity - item.reserved_quantity)}</strong></td>
                  <td>
                    <button class="btn btn-outline btn-sm" onclick="AdminManager.deleteInventory('${item.id}')" style="color: var(--status-cancelled); border-color: var(--status-cancelled);">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  },

  async openAddInventoryModal() {
    let products = [], warehouses = [];
    try { products = await API.getProducts(); } catch (e) {}
    try { warehouses = await API.getWarehouses(); } catch (e) {}

    const modal = document.getElementById('order-detail-modal');
    const modalContent = document.getElementById('order-detail-modal-body');
    if (!modal || !modalContent) return;

    modalContent.innerHTML = `
      <h3 style="font-weight: 800; font-size: 1.3rem; margin-bottom: 0.5rem;">Assign Stock to Warehouse (POST /api/v1/inventory)</h3>
      <p style="font-size: 0.85rem; color: var(--medium-gray); margin-bottom: 1.25rem;">Type or paste the exact Product ID and Warehouse ID below.</p>

      <form id="admin-add-inventory-form">
        <div class="form-group">
          <label class="form-label">Product ID (Type or Paste UUID) *</label>
          <input type="text" id="admin-inv-product" class="form-control" list="inv-products-datalist" placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000" required />
          <datalist id="inv-products-datalist">
            ${products.map(p => `<option value="${p.id}">${p.name} (ID: ${p.id})</option>`).join('')}
          </datalist>
          <small style="color: var(--medium-gray); font-size: 0.78rem;">Tip: You can copy any Product ID from the Products Catalog tab.</small>
        </div>

        <div class="form-group">
          <label class="form-label">Warehouse ID (Type or Paste ID) *</label>
          <input type="text" id="admin-inv-warehouse" class="form-control" list="inv-warehouses-datalist" placeholder="e.g. wh-delhi-01 or warehouse UUID" required />
          <datalist id="inv-warehouses-datalist">
            ${warehouses.map(w => `<option value="${w.id}">${w.name || w.id}</option>`).join('')}
          </datalist>
          <small style="color: var(--medium-gray); font-size: 0.78rem;">Tip: You can type or pick from existing darkstore warehouses.</small>
        </div>

        <div class="form-group">
          <label class="form-label">Stock Quantity to Assign *</label>
          <input type="number" id="admin-inv-quantity" class="form-control" min="1" placeholder="e.g. 100" required />
        </div>

        <button type="submit" class="btn btn-primary btn-block" style="padding: 0.85rem;">Save Inventory Stock Record</button>
      </form>
    `;

    modal.classList.add('active');

    const form = document.getElementById('admin-add-inventory-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const product_id = document.getElementById('admin-inv-product').value.trim();
        const warehouse_id = document.getElementById('admin-inv-warehouse').value.trim();
        const quantity = parseInt(document.getElementById('admin-inv-quantity').value || 0);

        if (!product_id || !warehouse_id) {
          Utils.showToast('Please enter valid Product ID and Warehouse ID strings', 'warning');
          return;
        }

        try {
          await API.adminCreateInventory({ product_id, warehouse_id, quantity });
          Utils.showToast('Stock assigned to warehouse in Inventory Service DB!', 'success');
          modal.classList.remove('active');
          this.switchTab('inventory');
        } catch (err) {
          Utils.showToast(`Inventory Service Error: ${err.message}`, 'error');
        }
      };
    }
  },

  async deleteInventory(id) {
    if (!confirm('Are you sure you want to delete this inventory record?')) return;
    try {
      await API.adminDeleteInventory(id);
      Utils.showToast('Inventory record deleted', 'info');
      this.switchTab('inventory');
    } catch (e) {
      Utils.showToast(`Delete Error: ${e.message}`, 'error');
    }
  },

  openAddCategoryModal() {
    const modal = document.getElementById('order-detail-modal');
    const modalContent = document.getElementById('order-detail-modal-body');
    if (!modal || !modalContent) return;

    modalContent.innerHTML = `
      <h3 style="font-weight: 800; font-size: 1.3rem; margin-bottom: 0.5rem;">Add Category (POST /api/v1/categories)</h3>
      <form id="admin-add-category-form">
        <div class="form-group">
          <label class="form-label">Category Name *</label>
          <input type="text" id="admin-c-name" class="form-control" placeholder="e.g. Fresh Fruits" required />
        </div>

        <div class="form-group">
          <label class="form-label">Upload Category Photo File 📁</label>
          <input type="file" id="admin-c-image-file" class="form-control" accept="image/*" />
        </div>

        <button type="submit" class="btn btn-primary btn-block">Upload Photo & Insert Category into Database</button>
      </form>
    `;

    modal.classList.add('active');

    const form = document.getElementById('admin-add-category-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('admin-c-name').value.trim();
        const fileInput = document.getElementById('admin-c-image-file');

        let image_url = '';
        if (fileInput && fileInput.files && fileInput.files[0]) {
          image_url = await this.compressImageFile(fileInput.files[0], 120, 120);
        }

        try {
          await API.adminCreateCategory({ name, image_url });
          Utils.showToast(`Category "${name}" created in database!`, 'success');
          modal.classList.remove('active');
          this.switchTab('categories');
          if (window.HomeManager) window.HomeManager.loadCategoriesAndBrands();
        } catch (err) {
          Utils.showToast(`Error: ${err.message}`, 'error');
        }
      };
    }
  },

  openAddBrandModal() {
    const modal = document.getElementById('order-detail-modal');
    const modalContent = document.getElementById('order-detail-modal-body');
    if (!modal || !modalContent) return;

    modalContent.innerHTML = `
      <h3 style="font-weight: 800; font-size: 1.3rem; margin-bottom: 0.5rem;">Add Brand (POST /api/v1/brands)</h3>
      <form id="admin-add-brand-form">
        <div class="form-group">
          <label class="form-label">Brand Name *</label>
          <input type="text" id="admin-b-name" class="form-control" placeholder="e.g. Nestle" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Add Brand to Database</button>
      </form>
    `;

    modal.classList.add('active');

    const form = document.getElementById('admin-add-brand-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('admin-b-name').value.trim();
        try {
          await API.adminCreateBrand({ name });
          Utils.showToast(`Brand "${name}" created in database!`, 'success');
          modal.classList.remove('active');
          this.switchTab('categories');
          if (window.HomeManager) window.HomeManager.loadCategoriesAndBrands();
        } catch (err) {
          Utils.showToast(`Error: ${err.message}`, 'error');
        }
      };
    }
  },

  async deleteCategory(id) {
    if (!confirm('Are you sure you want to delete this category from the database?')) return;
    try {
      await API.adminDeleteCategory(id);
      Utils.showToast('Category deleted from database', 'info');
      this.switchTab('categories');
      if (window.HomeManager) window.HomeManager.loadCategoriesAndBrands();
    } catch (e) {
      Utils.showToast(`Delete Error: ${e.message}`, 'error');
    }
  },

  async deleteBrand(id) {
    if (!confirm('Are you sure you want to delete this brand from the database?')) return;
    try {
      await API.adminDeleteBrand(id);
      Utils.showToast('Brand deleted from database', 'info');
      this.switchTab('categories');
      if (window.HomeManager) window.HomeManager.loadCategoriesAndBrands();
    } catch (e) {
      Utils.showToast(`Delete Error: ${e.message}`, 'error');
    }
  },

  // 5. Orders Management Tab
  async renderOrdersTab(container) {
    let orders = [];
    try {
      orders = await API.adminGetAllOrders();
    } catch (e) {
      orders = [];
    }

    container.innerHTML = `
      <h2 style="font-weight: 800; font-size: 1.5rem; margin-bottom: 1.5rem;">All Customer Orders (${orders.length})</h2>

      ${orders.length === 0 ? `<p style="color: var(--medium-gray);">No orders recorded in Order Service.</p>` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Delivery Address</th>
                <th>Warehouse</th>
                <th>Total</th>
                <th>Order Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${orders.map(o => `
                <tr>
                  <td><strong>#${o.id}</strong></td>
                  <td>${o.delivery_address || 'Address'}</td>
                  <td>${o.warehouse_id || 'WH'}</td>
                  <td>${Utils.formatCurrency(o.total_amount || 0)}</td>
                  <td>
                    <select class="status-select" onchange="AdminManager.updateOrderStatus('${o.id}', this.value)">
                      <option value="Pending" ${o.order_status === 'Pending' ? 'selected' : ''}>Pending</option>
                      <option value="Confirmed" ${o.order_status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
                      <option value="Packed" ${o.order_status === 'Packed' ? 'selected' : ''}>Packed</option>
                      <option value="Shipped" ${o.order_status === 'Shipped' ? 'selected' : ''}>Shipped</option>
                      <option value="Out For Delivery" ${o.order_status === 'Out For Delivery' ? 'selected' : ''}>Out For Delivery</option>
                      <option value="Delivered" ${o.order_status === 'Delivered' ? 'selected' : ''}>Delivered</option>
                      <option value="Cancelled" ${o.order_status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                  </td>
                  <td>
                    <button class="btn btn-outline btn-sm" style="color: var(--status-cancelled); border-color: var(--status-cancelled);" onclick="AdminManager.deleteOrder('${o.id}')">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  },

  async updateOrderStatus(orderId, newStatus) {
    try {
      await API.adminUpdateOrderStatus(orderId, newStatus);
      Utils.showToast(`Order #${orderId} status updated to ${newStatus}`, 'success');
    } catch (e) {
      Utils.showToast(`Error: ${e.message}`, 'error');
    }
  },

  async deleteOrder(orderId) {
    if (!confirm('Delete order?')) return;
    try {
      await API.adminDeleteOrder(orderId);
      Utils.showToast('Order deleted', 'info');
      this.switchTab('orders');
    } catch (e) {
      Utils.showToast(`Error: ${e.message}`, 'error');
    }
  },

  // 6. Users Tab
  async renderUsersTab(container) {
    let users = [];
    try {
      users = await API.adminGetUsers();
    } catch (e) {
      users = [];
    }

    container.innerHTML = `
      <h2 style="font-weight: 800; font-size: 1.5rem; margin-bottom: 1.5rem;">User Accounts (${users.length})</h2>

      ${users.length === 0 ? `<p style="color: var(--medium-gray);">No users found in Auth Service database.</p>` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>User ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              ${users.map(u => `
                <tr>
                  <td>${u.id}</td>
                  <td><strong>${u.name}</strong></td>
                  <td>${u.email}</td>
                  <td><span class="badge badge-confirmed">${u.role || 'customer'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  }
};
