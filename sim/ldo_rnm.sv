// ============================================================
// 4-bit Trimmable LDO — Verilator 5.038 -Wall-Clean SV-RNM Model
// Simulate: verilator --binary -Wall --trace ldo_rnm.sv ldo_rnm_tb.sv && ./obj_dir/Vldo_rnm
// ============================================================
module ldo_rnm (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       en,
    input  logic [3:0] trim,
    input  logic       inject_trim2_sa0,
    input  real        vin,
    input  real        temp_c,
    input  int         proc_corner, // 0=FF, 1=TT, 2=SS
    output real        vout,
    output logic       pgood
);
    localparam real V_UVLO = 1.65;
    localparam real V_BASE = 1.08;
    localparam real V_LSB  = 0.020;

    logic [3:0] eff_trim;
    real        pvt_drift, v_target;

    always_comb begin
        eff_trim  = inject_trim2_sa0 ? (trim & 4'b1011) : trim;
        pvt_drift = ((proc_corner == 0) ? 0.004 : (proc_corner == 2) ? -0.004 : 0.0)
                  + ((temp_c - 25.0) * 0.00003);
        v_target  = V_BASE + (real'(eff_trim) * V_LSB) + pvt_drift;

        if (!rst_n || !en || (vin < V_UVLO)) begin
            vout  = 0.0;
            pgood = 1'b0;
        end else begin
            vout  = v_target;
            pgood = (vout >= (V_BASE + (real'(trim) * V_LSB) - 0.065));
        end
    end
endmodule
