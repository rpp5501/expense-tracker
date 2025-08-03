describe('Authentication Flow', () => {
  beforeEach(() => {
    cy.visit('/')
  })

  it('should display login page', () => {
    cy.get('input[type="email"]').should('be.visible')
    cy.get('input[type="password"]').should('be.visible')
    cy.get('button[type="submit"]').should('contain', 'Sign In')
  })

  it('should show validation errors for empty fields', () => {
    cy.get('button[type="submit"]').click()
    cy.get('form').should('contain', 'required')
  })

  it('should register new user', () => {
    cy.get('a').contains('Sign Up').click()
    
    cy.get('input[type="text"]').type('Test User')
    cy.get('input[type="email"]').type('test@example.com')
    cy.get('input[type="password"]').type('password123')
    cy.get('button[type="submit"]').click()
    
    // Should redirect to dashboard after successful registration
    cy.url().should('include', '/dashboard')
  })

  it('should login existing user', () => {
    cy.get('input[type="email"]').type('test@example.com')
    cy.get('input[type="password"]').type('password123')
    cy.get('button[type="submit"]').click()
    
    // Should redirect to dashboard after successful login
    cy.url().should('include', '/dashboard')
  })
})