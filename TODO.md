# TODO List for CleanWork Platform Updates

## 1. Backend Updates
- [ ] Add users table to database schema (id, email, password, role)
- [ ] Install bcryptjs and jsonwebtoken for auth
- [ ] Add auth routes: /api/register, /api/login
- [ ] Add JWT middleware for protected routes
- [ ] Update demandas CRUD to include user_id, role checks (users can only delete own, admins all)
- [ ] Add route for obras count
- [ ] Update obras creation to increment counts

## 2. Frontend Authentication
- [ ] Install jwt-decode, axios interceptors for auth
- [ ] Create Login/Register components
- [ ] Add auth state management (context or redux)
- [ ] Protect routes/components based on role

## 3. UI Changes
- [ ] Add tabs: Home (map), Obras (demandas list + graph)
- [ ] Move demandas from home to Obras tab
- [ ] Add graph component (bar chart for obras by region) using Chart.js
- [ ] Update counts display in UI

## 4. Map Adjustments
- [ ] Change neighborhood input to dropdown with São Luís neighborhoods
- [ ] Customize marker icons/colors (obras: blue, demandas: red)
- [ ] Prevent zoom on neighborhood selection in mini map
- [ ] Update map to show graph or counts if needed

## 5. DemandaForm Updates
- [ ] Change bairro to Select dropdown
- [ ] Link to user auth (usuario_id from logged user)

## 6. DemandasList Updates
- [ ] Add delete button only for own demands or admins
- [ ] Show user info if admin

## 7. Testing and Followup
- [ ] Test login/register
- [ ] Test role permissions
- [ ] Test map markers and graph
- [ ] Update README if needed
